/**
 * Four checks added to the Exception Report in 3.0.46, each one a question a
 * reviewer found by hand in real books before the report asked it.
 *
 * - Money moving between two of the company's own bank accounts, booked on at
 *   least one side to income, an expense, a loan or equity instead of to the
 *   other bank account.
 * - Customers, or vendors, entered twice under one name.
 * - Manual journal entries for a round thousand that touch no money account.
 * - Bills and expenses above a size with no document attached.
 *
 * Like `exceptions.ts`, this module is pure: it is handed rows already read and
 * returns an answer. It reads no clock, database or file.
 *
 * Money is integer minor units throughout.
 */

import type { AccountType } from "@/lib/domain/accounts";

/* ----------------------------------------------------------- shared inputs */

/** The chart, as these checks need it: what kind of account, and whether money only passes through it. */
export interface ReviewChartAccount {
  id: string;
  accountType: AccountType;
  isClearing: boolean;
}

/** A bank account the company holds, with the ledger account behind it. */
export interface ReviewBank {
  bankAccountId: string;
  accountId: string;
  accountName: string;
}

/* ------------------------------------------------- transfers booked through */

/** One line of a bank statement, as Bank Transactions holds it. */
export interface ReviewBankLine {
  id: string;
  bankAccountId: string;
  date: string;
  description: string;
  /** Signed: money in is positive, money out negative. */
  amountMinor: number;
  status: "unmatched" | "matched" | "ignored";
}

/**
 * Where a categorised bank line went: one row per account on the other side of
 * its entry, as `acc_bank_transaction_postings()` returns them. A line settled
 * against an invoice or a bill has no row here.
 */
export interface ReviewLinePosting {
  bankTransactionId: string;
  journalEntryId: string;
  entryNumber: string;
  accountId: string;
  accountCode: string;
  accountName: string;
}

export interface BookedAccount {
  accountId: string;
  accountCode: string;
  accountName: string;
}

/**
 * How one side of a transfer was booked. `through`: to income, an expense, a
 * loan or equity, which is what the check asks about. `other`: to an asset that
 * money passes through, such as a clearing account, which is a proper way to
 * book a transfer. `waiting`: still on Bank Transactions, not categorised.
 */
export type LineBooking =
  | { kind: "through" | "other"; accounts: BookedAccount[]; entryId: string; entryNumber: string }
  | { kind: "waiting" };

export interface TransferLeg {
  lineId: string;
  bankAccountId: string;
  accountName: string;
  date: string;
  description: string;
  booking: LineBooking;
}

export interface TransferThroughRow {
  key: string;
  amountMinor: number;
  out: TransferLeg;
  in: TransferLeg;
  /** A confirmation or payment number both descriptions carry; null when there is none. */
  sharedReference: string | null;
  daysApart: number;
}

/** The transfers booked the same way on each side, with their total. */
export interface TransferThroughGroup {
  key: string;
  /** How the money out was booked, "2600 Shareholder Loan". */
  outLabel: string;
  /** How the money in was booked. */
  inLabel: string;
  totalMinor: number;
  rows: TransferThroughRow[];
}

/** How far apart the two sides may be dated: a transfer clears the next business day, a weekend adds two. */
export const TRANSFER_WINDOW_DAYS = 3;

/** Smaller pairs are left out: below this, a fee and a sale of the same amount meet by chance too often. */
export const TRANSFER_FLOOR_UNITS = 1_000;

/**
 * Account types a transfer should never be booked to. Booked to one of these,
 * a transfer inflates sales and costs, or runs a loan or the owner's equity up
 * and down by money that never left the company.
 */
const THROUGH_TYPES: ReadonlySet<AccountType> = new Set<AccountType>([
  "income",
  "other_income",
  "cost_of_goods_sold",
  "expense",
  "other_expense",
  "current_liability",
  "long_term_liability",
  "equity",
]);

const NOT_BOOKED = "Not yet categorized";

function dayNumber(iso: string): number {
  return Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86_400_000;
}

/**
 * The tokens a confirmation number could be: six characters or more, at least
 * two of them digits, and not a masked account number (`XXXXX123987`), which
 * banks print on both sides of every transfer and so proves nothing.
 */
function referenceTokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const token of text.toUpperCase().split(/[^A-Z0-9]+/)) {
    if (token.length < 6) continue;
    if ((token.match(/[0-9]/g) ?? []).length < 2) continue;
    if (/^X{2,}/.test(token)) continue;
    out.add(token);
  }
  return out;
}

/** The longest confirmation-like token two descriptions share, or null. */
export function sharedReference(a: string, b: string): string | null {
  const left = referenceTokens(a);
  let best: string | null = null;
  for (const token of referenceTokens(b)) {
    if (left.has(token) && (best === null || token.length > best.length)) best = token;
  }
  return best;
}

function sideLabel(booking: LineBooking): string {
  if (booking.kind === "waiting") return NOT_BOOKED;
  return booking.accounts.map((a) => `${a.accountCode} ${a.accountName}`).join(" + ");
}

export interface TransferPair {
  out: ReviewBankLine;
  in: ReviewBankLine;
}

/**
 * Money out of one of the company's bank accounts and the same amount into
 * another, dated at most `TRANSFER_WINDOW_DAYS` apart, from the floor up, and
 * matching one to one: a line that could pair with two others is not guessed
 * at. Ignored lines and lines on accounts not in `banks` take no part.
 *
 * The service reads where these lines were booked only when there are pairs,
 * which in most books there are none.
 */
export function transferPairs(
  lines: readonly ReviewBankLine[],
  banks: readonly ReviewBank[],
  floorMinor: number,
): TransferPair[] {
  const own = new Set(banks.map((b) => b.bankAccountId));
  const live = lines.filter((l) => l.status !== "ignored" && own.has(l.bankAccountId) && Math.abs(l.amountMinor) >= floorMinor);
  const insByAmount = new Map<number, ReviewBankLine[]>();
  for (const l of live) {
    if (l.amountMinor <= 0) continue;
    const list = insByAmount.get(l.amountMinor);
    if (list) list.push(l);
    else insByAmount.set(l.amountMinor, [l]);
  }
  const outs = live.filter((l) => l.amountMinor < 0);
  const candidates = new Map(
    outs.map((o) => [
      o.id,
      (insByAmount.get(-o.amountMinor) ?? []).filter(
        (i) => i.bankAccountId !== o.bankAccountId && Math.abs(dayNumber(i.date) - dayNumber(o.date)) <= TRANSFER_WINDOW_DAYS,
      ),
    ]),
  );
  const outsFor = new Map<string, number>();
  for (const list of candidates.values()) for (const i of list) outsFor.set(i.id, (outsFor.get(i.id) ?? 0) + 1);
  const pairs: TransferPair[] = [];
  for (const o of outs) {
    const found = candidates.get(o.id) ?? [];
    if (found.length === 1 && outsFor.get(found[0].id) === 1) pairs.push({ out: o, in: found[0] });
  }
  return pairs;
}

/**
 * Transfers between two of the company's own bank accounts that were booked,
 * on at least one side, to income, an expense, a loan or equity.
 *
 * A pair is money out of one bank account and the same amount into another,
 * dated at most three days apart, from the floor up. Only pairs that match one
 * to one are judged: a line that could pair with two others is not guessed at.
 * The money out must be dated inside the period; the money in may fall just
 * outside it, which is why the caller reads a few days either side.
 *
 * Left alone: a pair booked to the other bank account (a transfer, as it should
 * be), a pair either side of which was settled against a document (a customer
 * payment or a bill payment is not a transfer), a pair neither side of which is
 * categorised yet, and a pair routed through a clearing or other asset account.
 *
 * Grouped by how each side was booked, the most frequent first, then the
 * largest total; rows inside a group by date.
 */
export function transfersBookedThrough(input: {
  lines: readonly ReviewBankLine[];
  postings: readonly ReviewLinePosting[];
  banks: readonly ReviewBank[];
  chart: readonly ReviewChartAccount[];
  from: string;
  to: string;
  floorMinor: number;
}): TransferThroughGroup[] {
  const bankById = new Map(input.banks.map((b) => [b.bankAccountId, b]));
  const ownLedger = new Set(input.banks.map((b) => b.accountId));
  const typeOf = new Map(input.chart.map((a) => [a.id, a.accountType]));
  const postingsByLine = new Map<string, ReviewLinePosting[]>();
  for (const p of input.postings) {
    const list = postingsByLine.get(p.bankTransactionId);
    if (list) list.push(p);
    else postingsByLine.set(p.bankTransactionId, [p]);
  }

  /** Null: this side settles the question, and the pair is left alone. */
  const booking = (lineItem: ReviewBankLine): LineBooking | null => {
    const posted = postingsByLine.get(lineItem.id) ?? [];
    if (posted.length === 0) return lineItem.status === "unmatched" ? { kind: "waiting" } : null;
    if (posted.some((p) => ownLedger.has(p.accountId))) return null;
    const through = posted.filter((p) => THROUGH_TYPES.has(typeOf.get(p.accountId) as AccountType));
    const shown = through.length > 0 ? through : posted;
    return {
      kind: through.length > 0 ? "through" : "other",
      accounts: shown.map((p) => ({ accountId: p.accountId, accountCode: p.accountCode, accountName: p.accountName })),
      entryId: shown[0].journalEntryId,
      entryNumber: shown[0].entryNumber,
    };
  };
  const leg = (l: ReviewBankLine, b: LineBooking): TransferLeg => ({
    lineId: l.id,
    bankAccountId: l.bankAccountId,
    accountName: bankById.get(l.bankAccountId)?.accountName ?? "",
    date: l.date,
    description: l.description,
    booking: b,
  });

  const groups = new Map<string, TransferThroughGroup>();
  for (const { out, in: inn } of transferPairs(input.lines, input.banks, input.floorMinor)) {
    if (out.date < input.from || out.date > input.to) continue;
    const outBooking = booking(out);
    const inBooking = booking(inn);
    if (outBooking === null || inBooking === null) continue;
    if (outBooking.kind !== "through" && inBooking.kind !== "through") continue;
    const outLabel = sideLabel(outBooking);
    const inLabel = sideLabel(inBooking);
    const key = JSON.stringify([outLabel, inLabel]);
    const row: TransferThroughRow = {
      key: `${out.id}:${inn.id}`,
      amountMinor: inn.amountMinor,
      out: leg(out, outBooking),
      in: leg(inn, inBooking),
      sharedReference: sharedReference(out.description, inn.description),
      daysApart: Math.abs(dayNumber(inn.date) - dayNumber(out.date)),
    };
    const group = groups.get(key);
    if (group) {
      group.rows.push(row);
      group.totalMinor += row.amountMinor;
    } else {
      groups.set(key, { key, outLabel, inLabel, totalMinor: row.amountMinor, rows: [row] });
    }
  }
  for (const g of groups.values()) g.rows.sort((x, y) => x.out.date.localeCompare(y.out.date) || x.key.localeCompare(y.key));
  return [...groups.values()].sort(
    (x, y) => y.rows.length - x.rows.length || y.totalMinor - x.totalMinor || x.key.localeCompare(y.key),
  );
}

/** How many transfers the groups hold between them. */
export function transferThroughCount(groups: readonly TransferThroughGroup[]): number {
  return groups.reduce((n, g) => n + g.rows.length, 0);
}

/* ------------------------------------------------------- duplicate names */

export interface ReviewParty {
  id: string;
  name: string;
  isActive: boolean;
}

export interface DuplicateNameGroup {
  kind: "customer" | "vendor";
  key: string;
  parties: ReviewParty[];
}

/** Endings that make no difference to who a business is. */
const NAME_NOISE = new Set([
  "the",
  "inc",
  "incorporated",
  "llc",
  "pllc",
  "llp",
  "lp",
  "ltd",
  "limited",
  "co",
  "corp",
  "corporation",
  "company",
]);

/**
 * A name as these checks compare it: accents, capitals, punctuation and
 * spacing set aside, "&" read as "and", and endings such as Inc, LLC and Co
 * dropped. Empty when nothing is left.
 */
export function partyNameKey(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((word) => word !== "" && !NAME_NOISE.has(word))
    .join(" ");
}

function groupsOf(kind: DuplicateNameGroup["kind"], parties: readonly ReviewParty[]): DuplicateNameGroup[] {
  const byKey = new Map<string, ReviewParty[]>();
  for (const p of parties) {
    const key = partyNameKey(p.name);
    if (key === "") continue;
    const list = byKey.get(key);
    if (list) list.push(p);
    else byKey.set(key, [p]);
  }
  return [...byKey.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([key, list]) => ({ kind, key, parties: list }))
    .sort((x, y) => x.key.localeCompare(y.key));
}

/**
 * Customers entered twice, and vendors entered twice. A customer and a vendor
 * of the same name are not asked about: one business often buys and sells.
 */
export function duplicatePartyNames(
  customers: readonly ReviewParty[],
  vendors: readonly ReviewParty[],
): DuplicateNameGroup[] {
  return [...groupsOf("customer", customers), ...groupsOf("vendor", vendors)];
}

/* ------------------------------------------------------- round journals */

/** One line of a posted manual journal entry, with its account and its entry. */
export interface ReviewJournalLine {
  entryId: string;
  entryNumber: string;
  entryDate: string;
  description: string;
  accountId: string;
  accountName: string;
  accountType: AccountType;
  isClearing: boolean;
  debitMinor: number;
}

export interface RoundJournalRow {
  entryId: string;
  entryNumber: string;
  entryDate: string;
  description: string;
  amountMinor: number;
  accounts: string[];
}

/** Amounts that are an exact multiple of this many whole units are round. */
export const ROUND_UNITS = 1_000;
export const DEFAULT_ROUND_JOURNAL_UNITS = 5_000;

const MONEY_TYPES: ReadonlySet<AccountType> = new Set<AccountType>(["bank", "credit_card"]);

/**
 * Manual journal entries for an exact multiple of `roundMinor`, from
 * `thresholdMinor`, that touch no bank, card or clearing account.
 *
 * An entry that moves money is a payment keyed by hand, and payments are often
 * round; an adjusting entry in a round figure is usually an estimate, and an
 * estimate wants a note of where it came from. An entry since reversed, and the
 * reversal itself, are left out (`excluded`). The amount is the entry's total
 * debits. Largest first.
 */
export function roundNumberJournals(
  lines: readonly ReviewJournalLine[],
  excluded: ReadonlySet<string>,
  thresholdMinor: number,
  roundMinor: number,
): RoundJournalRow[] {
  const entries = new Map<string, RoundJournalRow & { money: boolean }>();
  for (const l of lines) {
    if (excluded.has(l.entryId)) continue;
    let e = entries.get(l.entryId);
    if (!e) {
      e = {
        entryId: l.entryId,
        entryNumber: l.entryNumber,
        entryDate: l.entryDate,
        description: l.description,
        amountMinor: 0,
        accounts: [],
        money: false,
      };
      entries.set(l.entryId, e);
    }
    e.amountMinor += l.debitMinor;
    if (MONEY_TYPES.has(l.accountType) || l.isClearing) e.money = true;
    if (!e.accounts.includes(l.accountName)) e.accounts.push(l.accountName);
  }
  return [...entries.values()]
    .filter((e) => !e.money && e.amountMinor >= thresholdMinor && roundMinor > 0 && e.amountMinor % roundMinor === 0)
    .map((e): RoundJournalRow => ({
      entryId: e.entryId,
      entryNumber: e.entryNumber,
      entryDate: e.entryDate,
      description: e.description,
      amountMinor: e.amountMinor,
      accounts: e.accounts,
    }))
    .sort((x, y) => y.amountMinor - x.amountMinor || x.entryDate.localeCompare(y.entryDate));
}

/* --------------------------------------------------- documents with no file */

export interface ReviewDocument {
  kind: "bill" | "expense";
  id: string;
  number: string | null;
  date: string;
  partyName: string;
  totalMinor: number;
  /** The entry it posted, which a click opens; null if it has none. */
  journalEntryId: string | null;
  status: string;
}

export type NoAttachmentRow = ReviewDocument;

export const DEFAULT_NO_ATTACHMENT_UNITS = 2_500;

/** Bills count once posted (open, part paid or paid); an expense once posted. */
const COUNTED_STATUS: Record<ReviewDocument["kind"], ReadonlySet<string>> = {
  bill: new Set(["open", "partial", "paid"]),
  expense: new Set(["posted"]),
};

/** The key an attachment is found by: the kind and the id, as the attachment records them. */
export function documentKey(kind: ReviewDocument["kind"], id: string): string {
  return `${kind}:${id}`;
}

/**
 * Posted bills and expenses from `thresholdMinor` with no document attached
 * (`attached` holds `documentKey`s). Without the vendor's invoice or the
 * receipt there is nothing to show for the cost. Largest first.
 */
export function documentsWithoutAttachment(
  documents: readonly ReviewDocument[],
  attached: ReadonlySet<string>,
  thresholdMinor: number,
): NoAttachmentRow[] {
  return documents
    .filter(
      (d) =>
        COUNTED_STATUS[d.kind].has(d.status) &&
        d.totalMinor >= thresholdMinor &&
        !attached.has(documentKey(d.kind, d.id)),
    )
    .sort((x, y) => y.totalMinor - x.totalMinor || x.date.localeCompare(y.date));
}
