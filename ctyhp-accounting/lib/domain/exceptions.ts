/**
 * The seventeen checks a reviewer runs by hand. The four added in 3.0.46 live
 * in `exception-review-checks.ts` and are joined in here.
 *
 * From the client's prototype: "None of these is proof of an error. Each is a
 * question worth answering." Nothing here accuses; each check raises a
 * question, and the value is that somebody looked and can say why.
 *
 * This module is pure. It receives data that has already been read and returns
 * an answer. It imports nothing from `@/lib/db` or `@/lib/services`, and a test
 * in `tests/unit/exceptions.test.ts` fails if that ever changes — because a
 * report that could write is a report nobody can safely run on live books.
 *
 * Money is integer minor units, base currency, throughout.
 */

import { DEFAULT_TIME_ZONE } from "@/lib/domain/default-time-zone";
import { ACCOUNT_TYPE_LABEL, naturalBalance, type AccountType } from "@/lib/domain/accounts";
import { entryDisplayName, sourceLabel } from "@/lib/domain/entry-detail";
import {
  byLeftStandingThenName,
  clearingItemNoun,
  describeClearing,
  LEFT_STANDING,
  type ClearingItemNoun,
  type ClearingStanding,
  type ClearingView,
  type Money,
} from "@/lib/domain/clearing-accounts";
import { formatMoney, formatDateRange, formatDate, plural } from "@/lib/format";
import { fromMinor } from "@/lib/domain/money";
import { sanitizeExportFileName, type ReportExportSheet } from "@/lib/domain/report-export";
import type { BankStanding } from "@/lib/domain/bank-standing";
import type { LedgerBalance } from "@/lib/domain/reports";
import {
  belowZeroRows,
  belowZeroSheetText,
  statementBalanceRows,
  statementBalanceSheetText,
  type BankAccountAlerts,
  type BelowZeroRow,
  type StatementBalanceRow,
} from "@/lib/domain/statement-alerts";
import type { TransactionListRow } from "@/lib/domain/transaction-list";
import {
  overrideDay,
  overrideMoment,
  overrideStatus,
  quotedReason,
  type NamedStatementOverride,
} from "@/lib/domain/statement-overrides";
import {
  groupReconciliationChanges,
  type ChangedReconciliation,
  type ReconciliationChange,
  reconciliationChangeSentences,
} from "@/lib/domain/reconciliation-changes";
import {
  candidateNote,
  checkTransfers,
  destinationSentence,
  type TransferRow,
} from "@/lib/domain/transfer-legs";
import {
  DEFAULT_NO_ATTACHMENT_UNITS,
  DEFAULT_ROUND_JOURNAL_UNITS,
  documentKey,
  documentsWithoutAttachment,
  duplicatePartyNames,
  ROUND_UNITS,
  roundNumberJournals,
  TRANSFER_FLOOR_UNITS,
  transferThroughCount,
  transfersBookedThrough,
  type DuplicateNameGroup,
  type LineBooking,
  type NoAttachmentRow,
  type ReviewBankLine,
  type ReviewChartAccount,
  type ReviewDocument,
  type ReviewJournalLine,
  type ReviewLinePosting,
  type ReviewParty,
  type RoundJournalRow,
  type TransferThroughGroup,
} from "@/lib/domain/exception-review-checks";

/** Re-exported so a caller needs one import to build the input, not three. */
export type { LedgerBalance, TransactionListRow };

/**
 * The seventeen, named once.
 *
 * The screen draws its section headings from here and the service names a
 * failed read from here, so a check cannot be called two different things in
 * two different places.
 */
export const CHECK_LABEL = {
  duplicates: "Entries recorded more than once",
  checkNumber: "A check number used twice on one account",
  clearing: "Clearing accounts that have not emptied",
  wrongWay: "A balance pointing the wrong way",
  incomeNoCost: "A year with income and no costs",
  unreconciled: "Bank accounts not agreed to a statement",
  futureDated: "Entries dated in the future",
  holding: "Still sitting in a holding account",
  statementBalance: "Entries that look like a statement balance",
  belowZero: "Bank accounts below zero since their last statement",
  noLongerAgree: "Reconciliations that no longer agree",
  statementOverride: "Statements imported out of balance",
  transferOneSide: "Transfers cleared on one side only",
  transferThrough: "Transfers booked through income, an expense or a loan",
  roundJournal: "Round-figure journal entries",
  noAttachment: "Bills and expenses with no document attached",
  duplicateNames: "Customers or vendors entered twice",
} as const;

export type CheckKey = keyof typeof CHECK_LABEL;

/** How many checks the report runs: one per label, so the two cannot disagree. */
export const CHECK_COUNT = Object.keys(CHECK_LABEL).length;

/** The checks added in 3.0.46, which read their own data and can be left out where nobody shows them. */
export const REVIEW_CHECKS: readonly CheckKey[] = ["transferThrough", "roundJournal", "noAttachment", "duplicateNames"];

/**
 * The sizes the 3.0.46 checks start from, in whole units of the base currency.
 * The two the reader may change arrive from the screen; the transfer floor is fixed.
 */
export interface ReviewThresholdUnits {
  roundJournal: number;
  noAttachment: number;
}

export const DEFAULT_REVIEW_THRESHOLDS: ReviewThresholdUnits = {
  roundJournal: DEFAULT_ROUND_JOURNAL_UNITS,
  noAttachment: DEFAULT_NO_ATTACHMENT_UNITS,
};

/** The same thresholds in minor units, as the report ran them, so the screen can say what it ran. */
export interface ReviewThresholds {
  roundJournalMinor: number;
  noAttachmentMinor: number;
  transferFloorMinor: number;
  /** A round figure is an exact multiple of this. */
  roundMinor: number;
}

/** Whole units to minor units at the base currency's decimals. */
export function reviewThresholds(units: ReviewThresholdUnits, decimals: number): ReviewThresholds {
  const scale = 10 ** decimals;
  return {
    roundJournalMinor: Math.round(units.roundJournal * scale),
    noAttachmentMinor: Math.round(units.noAttachment * scale),
    transferFloorMinor: TRANSFER_FLOOR_UNITS * scale,
    roundMinor: ROUND_UNITS * scale,
  };
}

/* ---------------------------------------------------------------- inputs */

/**
 * An account with its cumulative balance and the classification the checks need.
 *
 * Extends `LedgerBalance` rather than restating it: the report reads its
 * balances through `acc_ledger_balances`, and a second "account with a balance"
 * shape would be free to drift from the first.
 */
export interface ExceptionAccount extends LedgerBalance {
  /**
   * Said on the account (migration 0125) rather than guessed from its detail
   * type's wording: Accumulated Depreciation, Allowance for Doubtful Accounts,
   * Sales Returns, Owner's Draw.
   */
  isContra: boolean;
  /** Ticked as a clearing account (migration 0145): money that should pass through and empty. */
  isClearing: boolean;
  /** The account's detail type, which decides whether its items are called receipts or entries. */
  detailType: string | null;
}

export interface ExceptionBankAccount {
  bankAccountId: string;
  /** The general-ledger account behind the bank account. */
  accountId: string;
  accountName: string;
  /** The latest completed reconciliation's statement date, or null for never. */
  lastReconciledDate: string | null;
}

/** A payment carrying the reference a statement is reconciled by. */
export interface ExceptionPaymentRef {
  /** For a journal entry, the entry and the account together: one entry can move money through two. */
  paymentId: string;
  /** A customer payment, a bill payment, or (2.98) a manual journal entry against a bank or card account. */
  kind: "customer" | "vendor" | "journal";
  paymentNumber: string | null;
  /**
   * The journal entry this payment posted, which is the only key that can join
   * a payment to a row of the transaction list. Document numbers cannot: a
   * payment's number and its entry's number come from separate sequences
   * (`PMT-`/`BP-` against `JE-`), so they are never equal.
   */
  journalEntryId: string | null;
  paymentDate: string;
  reference: string;
  /** The bank or credit-card account the money moved through. */
  accountId: string;
  accountName: string;
  partyName: string;
  amountMinor: number;
}

export interface YearTotals {
  year: string;
  incomeMinor: number;
  costMinor: number;
}

/* --------------------------------------------------------------- outputs */

export interface WrongWayRow {
  accountId: string;
  accountCode: string;
  name: string;
  accountType: AccountType;
  /** Debit-positive, so a credit balance reads negative. */
  balanceMinor: number;
}

/** Debit-positive, so a credit balance reads negative. */
export function signedBalance(account: ExceptionAccount): number {
  return account.debitBase - account.creditBase;
}

/**
 * Largest question first.
 *
 * `wrongWayBalances` and `holdingAccounts` order their
 * findings this way, so it is written once: a reviewer works down from the
 * figure most worth explaining. `unreconciledBankAccounts` is the one balance
 * check that does not — it sorts by account name instead.
 */
function byLargestFirst<T extends { balanceMinor: number }>(rows: T[]): T[] {
  return rows.sort((x, y) => Math.abs(y.balanceMinor) - Math.abs(x.balanceMinor));
}

/**
 * An asset in credit, or a liability in debit.
 *
 * Sometimes right — an overdrawn account, a supplier overpaid — and sometimes a
 * posting on the wrong side. Contra accounts are left out, because pointing the
 * other way is their whole purpose.
 */
export function wrongWayBalances(accounts: readonly ExceptionAccount[]): WrongWayRow[] {
  const rows: WrongWayRow[] = [];
  for (const a of accounts) {
    if (a.isContra) continue;
    if (naturalBalance(a.accountType, a.debitBase, a.creditBase) >= 0) continue;
    rows.push({
      accountId: a.accountId,
      accountCode: a.accountCode,
      name: a.name,
      accountType: a.accountType,
      balanceMinor: signedBalance(a),
    });
  }
  return byLargestFirst(rows);
}

export interface HoldingRow {
  accountId: string;
  accountCode: string;
  name: string;
  balanceMinor: number;
}

/**
 * Both spellings of "uncategorised" are matched. The interface writes the
 * American one, but a chart imported from elsewhere may not.
 */
const HOLDING = /uncategori[sz]ed|suspense|ask my accountant/i;

/**
 * Anything left in a holding account has not been given a real account yet, so
 * it is in the wrong place on both statements.
 */
export function holdingAccounts(accounts: readonly ExceptionAccount[]): HoldingRow[] {
  const rows: HoldingRow[] = [];
  for (const a of accounts) {
    const balanceMinor = signedBalance(a);
    if (balanceMinor === 0 || !HOLDING.test(a.name)) continue;
    rows.push({ accountId: a.accountId, accountCode: a.accountCode, name: a.name, balanceMinor });
  }
  return byLargestFirst(rows);
}

export interface ClearingRow {
  accountId: string;
  accountCode: string;
  name: string;
  /** Debit-positive, as `wrongWayBalances` and `holdingAccounts` show balances. */
  balanceMinor: number;
  leftStanding: boolean;
  /** What the database answered for this account; the sentences are worked out from it. */
  standing: ClearingStanding;
  itemNoun: ClearingItemNoun;
}

/**
 * The two sentences a clearing row is read by, "{amount} across {n} receipts,
 * oldest {date}" and "No movement for {d} days, since {date}".
 *
 * The one place they are written: the screen and the export both call this with
 * the same money formatter, so they cannot word a row differently.
 */
export function clearingSentences(row: ClearingRow, asOf: string, money: Money): ClearingView {
  return describeClearing(row.standing, asOf, row.itemNoun, money);
}

/**
 * A clearing account should empty. One row for each account ticked as one that
 * still holds a balance at `asOf`, the ones left standing first.
 *
 * The balance is the ledger's; the standing only says how old it is. An account
 * with a balance but no standing row is still listed, and as left standing,
 * because a figure that cannot be dated never looks healthy.
 */
export function clearingAccountsNotEmptied(
  accounts: readonly ExceptionAccount[],
  standing: readonly ClearingStanding[],
  asOf: string,
): ClearingRow[] {
  const standingById = new Map(standing.map((x) => [x.accountId, x]));
  const rows: ClearingRow[] = [];
  for (const a of accounts) {
    const balanceMinor = signedBalance(a);
    if (!a.isClearing || balanceMinor === 0) continue;
    const s: ClearingStanding = standingById.get(a.accountId) ?? {
      accountId: a.accountId,
      balanceMinor,
      lastMovementDate: null,
      openCount: 0,
      openOldestDate: null,
      openMinor: Math.abs(balanceMinor),
    };
    const itemNoun = clearingItemNoun(a.detailType);
    rows.push({
      accountId: a.accountId,
      accountCode: a.accountCode,
      name: a.name,
      balanceMinor,
      leftStanding: describeClearing(s, asOf, itemNoun, String).leftStanding,
      standing: s,
      itemNoun,
    });
  }
  return rows.sort(byLeftStandingThenName);
}

export interface UnreconciledRow {
  bankAccountId: string;
  accountId: string;
  accountName: string;
  balanceMinor: number;
  lastReconciledDate: string | null;
  /** Entries on the account not yet on a completed statement; null when the standing was not read. */
  sinceCount: number | null;
  /** Their net effect on the balance, in minor units; null when not read. */
  sinceNetMinor: number | null;
}

/**
 * A balance nobody has proved against the bank.
 *
 * An account with nothing in it is not asked about: there is no balance to
 * prove, and a closed account would otherwise stay on the list forever.
 */
export function unreconciledBankAccounts(
  banks: readonly ExceptionBankAccount[],
  balanceByAccountId: ReadonlyMap<string, number>,
  to: string,
  standing: readonly BankStanding[] = [],
): UnreconciledRow[] {
  const standingById = new Map(standing.map((x) => [x.bankAccountId, x]));
  const rows: UnreconciledRow[] = [];
  for (const b of banks) {
    const balanceMinor = balanceByAccountId.get(b.accountId) ?? 0;
    if (balanceMinor === 0) continue;
    if (b.lastReconciledDate !== null && b.lastReconciledDate >= to) continue;
    rows.push({
      bankAccountId: b.bankAccountId,
      accountId: b.accountId,
      accountName: b.accountName,
      balanceMinor,
      lastReconciledDate: b.lastReconciledDate,
      sinceCount: standingById.get(b.bankAccountId)?.sinceCount ?? null,
      sinceNetMinor: standingById.get(b.bankAccountId)?.sinceNetMinor ?? null,
    });
  }
  return rows.sort((x, y) => x.accountName.localeCompare(y.accountName));
}

/** A completed reconciliation that has changed since it was signed off, with its bank account's name. */
export interface NoLongerAgreeRow extends ChangedReconciliation {
  accountName: string;
}

/**
 * Completed reconciliations that no longer agree: one row each, with every
 * change made to it since sign-off (voided, reversed, posted afterwards, or a
 * total that no longer adds up).
 *
 * Named from the bank accounts it is joined to; a reconciliation of an account
 * that is not in the list has no name to show and is left out. `asOf` leaves
 * out reconciliations whose statement ends after the report date.
 */
export function reconciliationsNoLongerAgreeing(
  banks: readonly ExceptionBankAccount[],
  changes: readonly ReconciliationChange[],
  asOf?: string,
): NoLongerAgreeRow[] {
  const nameById = new Map(banks.map((b) => [b.bankAccountId, b.accountName]));
  const rows: NoLongerAgreeRow[] = [];
  for (const rec of groupReconciliationChanges(changes, asOf)) {
    const accountName = nameById.get(rec.bankAccountId);
    if (accountName !== undefined) rows.push({ ...rec, accountName });
  }
  return rows.sort(
    (a, b) =>
      a.accountName.localeCompare(b.accountName) ||
      a.statementEndingDate.localeCompare(b.statementEndingDate) ||
      a.reconciliationId.localeCompare(b.reconciliationId),
  );
}

/** One transfer cleared on one side only, with its accounts named. */
export interface TransferOneSideRow {
  entryId: string;
  entryNumber: string;
  entryDate: string;
  amountMinor: number;
  clearedBankAccountId: string;
  clearedAccountName: string;
  clearedStatementDate: string;
  openBankAccountId: string;
  openAccountName: string;
  /** The account the money most likely went to; null when no other account shows it. */
  destinationName: string | null;
  candidateCount: number;
}

/** A transfer that a later entry corrected, named and with where the money went. */
export interface CorrectedTransferRow {
  entryId: string;
  entryNumber: string;
  entryDate: string;
  amountMinor: number;
  correctingEntryId: string;
  correctingEntryNumber: string;
  movedToName: string | null;
}

/** What the transfer check set aside, for its note. */
export interface TransferSummary {
  /** Transfers with an open leg whose statements do not yet reach the entry date. */
  notYetCheckable: number;
  corrected: CorrectedTransferRow[];
  /** Entries with more than two bank lines. */
  skipped: number;
}

const UNNAMED_BANK_ACCOUNT = "A bank account not on the list";

/**
 * Transfers whose two legs did not clear on both statements, from the rows of
 * `acc_transfer_legs()`. `today` is the company's, supplied by the caller.
 */
export function transfersClearedOnOneSide(
  banks: readonly ExceptionBankAccount[],
  rows: readonly TransferRow[],
  today: string,
): { rows: TransferOneSideRow[]; summary: TransferSummary } {
  const nameById = new Map(banks.map((b) => [b.bankAccountId, b.accountName]));
  const nameOf = (id: string) => nameById.get(id) ?? UNNAMED_BANK_ACCOUNT;
  const check = checkTransfers(rows, today);
  return {
    rows: check.flagged.map((f) => ({
      entryId: f.entryId,
      entryNumber: f.entryNumber,
      entryDate: f.entryDate,
      amountMinor: f.amountMinor,
      clearedBankAccountId: f.clearedBankAccountId,
      clearedAccountName: nameOf(f.clearedBankAccountId),
      clearedStatementDate: f.clearedStatementDate,
      openBankAccountId: f.openBankAccountId,
      openAccountName: nameOf(f.openBankAccountId),
      destinationName: f.destination ? nameOf(f.destination.bankAccountId) : null,
      candidateCount: f.candidateCount,
    })),
    summary: {
      notYetCheckable: check.notYetCheckable,
      skipped: check.skipped,
      corrected: check.corrected.map((c) => ({
        entryId: c.entryId,
        entryNumber: c.entryNumber,
        entryDate: c.entryDate,
        amountMinor: c.amountMinor,
        correctingEntryId: c.correctingEntryId,
        correctingEntryNumber: c.correctingEntryNumber,
        movedToName: c.movedToBankAccountId === null ? null : nameOf(c.movedToBankAccountId),
      })),
    },
  };
}

/** A flagged transfer as one sentence, for the export. */
export function transferOneSideSentence(row: TransferOneSideRow): string {
  const found = candidateNote(row.candidateCount);
  return `${row.entryNumber} cleared on ${row.clearedAccountName} (${formatDate(row.clearedStatementDate)} statement) and not on ${row.openAccountName}. ${destinationSentence(row.destinationName)}${found ? ` (${found})` : ""}.`;
}

const INCOME_TYPES: ReadonlySet<AccountType> = new Set<AccountType>(["income", "other_income"]);
const COST_TYPES: ReadonlySet<AccountType> = new Set<AccountType>([
  "cost_of_goods_sold",
  "expense",
  "other_expense",
]);

/**
 * Fold the monthly balance map into one row per calendar year.
 *
 * The map's keys are `YYYY-MM`, so the year is the first four characters. Both
 * sides are netted: a credit note against income and a refund against a cost
 * both belong in the total they reduce.
 */
export function yearTotalsFromMonthly(
  byMonth: ReadonlyMap<string, readonly LedgerBalance[]>,
): YearTotals[] {
  const years = new Map<string, YearTotals>();
  for (const [monthKey, balances] of byMonth) {
    const year = monthKey.slice(0, 4);
    const totals = years.get(year) ?? { year, incomeMinor: 0, costMinor: 0 };
    for (const b of balances) {
      if (INCOME_TYPES.has(b.accountType)) totals.incomeMinor += b.creditBase - b.debitBase;
      else if (COST_TYPES.has(b.accountType)) totals.costMinor += b.debitBase - b.creditBase;
    }
    years.set(year, totals);
  }
  return [...years.values()].sort((x, y) => x.year.localeCompare(y.year));
}

export interface IncomeNoCostRow {
  year: string;
  incomeMinor: number;
  costMinor: number;
  /**
   * Posted entries dated in the year, as the prototype shows beside it — a year
   * of income with three entries and a year with three hundred are different
   * questions. Null when the count could not be read; the check still stands.
   */
  entryCount: number | null;
}

/**
 * Revenue with nothing spent against it almost always means the period is only
 * part-entered. The profit shown for that year is not a profit.
 */
export function yearsWithIncomeAndNoCost(
  years: readonly YearTotals[],
  entryCountByYear: ReadonlyMap<string, number> = new Map(),
): IncomeNoCostRow[] {
  return years
    .filter((y) => y.incomeMinor > 0 && y.costMinor === 0)
    .map((y) => ({
      year: y.year,
      incomeMinor: y.incomeMinor,
      costMinor: y.costMinor,
      entryCount: entryCountByYear.get(y.year) ?? null,
    }));
}

export interface DuplicateGroup {
  /** Stable across renders, so the table can key rows by it. */
  key: string;
  entries: TransactionListRow[];
}

/**
 * Same date, same name, same reference, same accounts, same amount.
 *
 * The reference is the document's own — a check number, a wire reference —
 * never `entry_number`, which is unique by definition and would stop this check
 * ever firing.
 *
 * The name is the one the report shows: the customer or vendor, or else the
 * entry's description. A bank line has no customer or vendor, and its
 * description is the bank's own text of who paid — the prototype's payee. Keyed
 * on the party alone, every same-amount transfer on one day, from different
 * people, came out as one payment recorded several times.
 *
 * Repeated wages on one day are normal when several people are paid the same;
 * the same supplier paid twice usually is not.
 *
 * The key is JSON-encoded so a value containing the separator cannot make two
 * different entries look alike.
 */
export function duplicateEntries(
  rows: readonly TransactionListRow[],
  referenceByEntryId: ReadonlyMap<string, string>,
): DuplicateGroup[] {
  const groups = new Map<string, TransactionListRow[]>();
  for (const r of rows) {
    const key = JSON.stringify([
      r.entryDate,
      entryDisplayName(r),
      referenceByEntryId.get(r.entryId) ?? "",
      [...r.accountIds].sort(),
      r.amountMinor,
    ]);
    const bucket = groups.get(key);
    if (bucket) bucket.push(r);
    else groups.set(key, [r]);
  }
  return [...groups.entries()]
    .filter(([, entries]) => entries.length > 1)
    .map(([key, entries]) => ({ key, entries }))
    .sort((x, y) => x.entries[0].entryDate.localeCompare(y.entries[0].entryDate));
}

/**
 * Dated after today. Usually a typing slip in the year.
 *
 * Re-filtered here even though the read is already windowed, so the check
 * stands on its own and cannot be widened by a change to its caller.
 */
export function futureDatedEntries(
  rows: readonly TransactionListRow[],
  today: string,
): TransactionListRow[] {
  return rows
    .filter((r) => r.entryDate > today)
    .sort((x, y) => x.entryDate.localeCompare(y.entryDate));
}

/**
 * Manual journal lines against bank and card accounts, as references to scan
 * for a check number used twice: one per entry and account, for the money the
 * entry moved through that account. `rows` are journal lines with their
 * account and entry embedded; `reversed` names entries a reversal undid.
 */
export function journalReferenceRows(
  rows: readonly Record<string, unknown>[],
  reversed: ReadonlySet<string>,
): ExceptionPaymentRef[] {
  const byEntryAccount = new Map<string, ExceptionPaymentRef & { netMinor: number }>();
  for (const row of rows) {
    const entryId = row.journal_entry_id as string;
    if (reversed.has(entryId)) continue;
    const entry = (row.acc_journal_entry ?? {}) as Record<string, unknown>;
    const reference = ((entry.source_ref as string | null) ?? "").trim();
    if (reference === "") continue;
    const accountId = row.account_id as string;
    const key = `${entryId}:${accountId}`;
    const net = Number(row.debit_minor ?? 0) - Number(row.credit_minor ?? 0);
    const seen = byEntryAccount.get(key);
    if (seen) {
      seen.netMinor += net;
      continue;
    }
    byEntryAccount.set(key, {
      paymentId: key,
      kind: "journal",
      paymentNumber: (entry.entry_number as string | null) ?? null,
      journalEntryId: entryId,
      paymentDate: entry.entry_date as string,
      reference,
      accountId,
      accountName: ((row.acc_account as { name?: string } | null)?.name ?? "").trim(),
      partyName: ((entry.description as string | null) ?? "").trim(),
      amountMinor: 0,
      netMinor: net,
    });
  }
  return [...byEntryAccount.values()].map(({ netMinor, ...ref }) => ({ ...ref, amountMinor: Math.abs(netMinor) }));
}

/** How a reference's document is named on screen and in the export. */
export function paymentRefLabel(p: Pick<ExceptionPaymentRef, "kind" | "paymentNumber">): string {
  const noun = p.kind === "customer" ? "Payment" : p.kind === "vendor" ? "Bill payment" : "Journal entry";
  return `${noun} ${p.paymentNumber ?? ""}`.trim();
}

export interface CheckNumberClash {
  accountId: string;
  accountName: string;
  reference: string;
  payments: ExceptionPaymentRef[];
}

/**
 * Counted per bank account on purpose, so the same number in two different
 * check books is not flagged. Two entries against one number on one account
 * means one of them is miscoded, or the check was reissued.
 */
export function duplicateCheckNumbers(
  payments: readonly ExceptionPaymentRef[],
): CheckNumberClash[] {
  const groups = new Map<string, ExceptionPaymentRef[]>();
  for (const p of payments) {
    const reference = p.reference.trim();
    if (reference === "") continue;
    const key = JSON.stringify([p.accountId, reference]);
    const bucket = groups.get(key);
    if (bucket) bucket.push(p);
    else groups.set(key, [p]);
  }
  return [...groups.values()]
    .filter((ps) => ps.length > 1)
    .map((ps) => ({
      accountId: ps[0].accountId,
      accountName: ps[0].accountName,
      reference: ps[0].reference.trim(),
      payments: [...ps].sort((x, y) => x.paymentDate.localeCompare(y.paymentDate)),
    }))
    .sort(
      (x, y) =>
        x.accountName.localeCompare(y.accountName) || x.reference.localeCompare(y.reference),
    );
}

/* ------------------------------------------------ statements out of balance */

/** An override still open: no completed reconciliation has reached its last line. */
export interface StatementOverrideRow {
  batchId: string;
  bankAccountId: string;
  accountName: string;
  filename: string;
  /** The day it was imported in the company's time zone, `2026-10-08`. */
  importedDay: string;
  /** That day as the screen prints it, `10/08/2026`. */
  importedDate: string;
  /** The time of day in the company's time zone, `11:47 AM`. */
  importedTime: string;
  byName: string;
  outByMinor: number;
  reason: string;
  /** The day it became a question: the import's day. */
  openSince: string;
}

/**
 * One row for each open override, oldest first. Settled ones are the database's
 * answer (a completed reconciliation reached the last line) and are not listed.
 * An account missing from the bank accounts is named "Unknown account" rather
 * than dropped: an override must not vanish.
 */
export function openStatementOverrides(
  overrides: readonly NamedStatementOverride[],
  bankAccounts: readonly ExceptionBankAccount[],
  timeZone: string,
): StatementOverrideRow[] {
  const names = new Map(bankAccounts.map((b) => [b.bankAccountId, b.accountName]));
  return overrides
    .filter((o) => overrideStatus(o) === "open")
    // By the instant, not the day: two imports on one day keep the order they were made in.
    .sort((x, y) => Date.parse(x.importedAt) - Date.parse(y.importedAt) || x.batchId.localeCompare(y.batchId))
    .map((o) => {
      const moment = overrideMoment(o.importedAt, timeZone);
      const importedDay = overrideDay(o.importedAt, timeZone);
      return {
        batchId: o.batchId,
        bankAccountId: o.bankAccountId,
        accountName: names.get(o.bankAccountId) ?? "Unknown account",
        filename: o.filename,
        importedDay,
        importedDate: moment.date,
        importedTime: moment.time,
        byName: o.overriddenByName,
        // How far out, whichever way: the sign only says which side was short.
        outByMinor: Math.abs(o.outByMinor),
        reason: o.reason,
        openSince: importedDay,
      };
    });
}

/**
 * The sentence a row is read by, on the screen and in the export:
 * "bank-june.csv, imported 10/08/2026 at 11:47 AM by Dana Reyes, out by $12.00: “reason”. Open since 10/08/2026."
 */
export function statementOverrideSentence(row: StatementOverrideRow, money: Money): string {
  return (
    `${row.filename}, imported ${row.importedDate} at ${row.importedTime} by ${row.byName}, ` +
    `out by ${money(row.outByMinor)}: ${quotedReason(row.reason)} Open since ${formatDate(row.openSince)}.`
  );
}

/* ---------------------------------------------------------------- report */

export interface ExceptionReportInput {
  /** The as-of date every balance check reads at. */
  to: string;
  /** Supplied, never read from the clock, so the checks are deterministic. */
  today: string;
  accounts: readonly ExceptionAccount[];
  /** The clearing accounts' standing at `to`. Left out (or empty), a ticked account with a balance reads as left standing. */
  clearingStanding?: readonly ClearingStanding[];
  bankAccounts: readonly ExceptionBankAccount[];
  yearTotals: readonly YearTotals[];
  /** Posted entries per calendar year, for the years the income check flags. */
  entryCountByYear?: ReadonlyMap<string, number>;
  entriesInRange: readonly TransactionListRow[];
  entriesAfterToday: readonly TransactionListRow[];
  paymentReferences: readonly ExceptionPaymentRef[];
  /**
   * Each bank account's two statement alerts, found by the detectors in
   * `statement-alerts.ts`. Left out, the two statement checks find nothing.
   */
  statementAlerts?: readonly BankAccountAlerts[];
  /**
   * Each bank account's standing at `to`. Left out (or empty), the "not agreed"
   * rows carry no since figures.
   */
  bankStanding?: readonly BankStanding[];
  /**
   * Every change made to a completed reconciliation since it was signed off, as
   * `acc_reconciliation_changes()` returns them. Left out, the check finds nothing.
   */
  reconciliationChanges?: readonly ReconciliationChange[];
  /**
   * The legs of every transfer between two bank accounts, as `acc_transfer_legs()`
   * returns them. Left out, the check finds nothing.
   */
  transferRows?: readonly TransferRow[];
  /**
   * Every statement imported out of balance and not undone, open and settled,
   * as `acc_statement_overrides()` returns them. Only the open ones are listed.
   */
  statementOverrides?: readonly NamedStatementOverride[];
  /** The company's time zone, in which an override's date and time are printed. Left out, the default time zone. */
  timeZone?: string;
  /** The period's first day. Only the transfer check (3.0.46) needs it; left out, every transfer up to `to` is judged. */
  from?: string;
  /* The 3.0.46 checks. Each one left out finds nothing. */
  /** The chart's types, by which the transfer check judges where a bank line was booked. */
  chart?: readonly ReviewChartAccount[];
  /** Bank lines dated from a few days before the period to a few days after it. */
  bankLines?: readonly ReviewBankLine[];
  /** Where each categorised bank line was booked, as `acc_bank_transaction_postings()` returns it. */
  linePostings?: readonly ReviewLinePosting[];
  customers?: readonly ReviewParty[];
  vendors?: readonly ReviewParty[];
  /** The lines of posted manual journal entries dated in the period. */
  manualJournalLines?: readonly ReviewJournalLine[];
  /** Entries a reversal undid, and the reversals themselves. */
  reversedEntryIds?: ReadonlySet<string>;
  /** Bills and expenses dated in the period, from the attachment threshold up. */
  documents?: readonly ReviewDocument[];
  /** Which of them carry a document, by `documentKey`. */
  attachedDocuments?: ReadonlySet<string>;
  /** The sizes the 3.0.46 checks start from. Left out, the defaults at two decimals. */
  thresholds?: ReviewThresholds;
  /**
   * Checks whose data could not be read. They are reported as unavailable
   * rather than as "nothing found", because a check that could not run and a
   * check that found nothing are opposite answers.
   */
  unavailable: readonly CheckKey[];
  /**
   * Why a check could not run, where the reason is not a failed read: running
   * the report again will not help when the reader's role cannot see the data.
   */
  unavailableReasons?: Partial<Record<CheckKey, string>>;
}

export interface ExceptionReport {
  entriesExamined: number;
  questionsRaised: number;
  checksRun: number;
  unavailable: CheckKey[];
  /** Why a check could not run, where running the report again would not help. */
  unavailableReasons: Partial<Record<CheckKey, string>>;
  duplicates: DuplicateGroup[];
  checkNumberClashes: CheckNumberClash[];
  clearing: ClearingRow[];
  wrongWay: WrongWayRow[];
  incomeNoCost: IncomeNoCostRow[];
  unreconciled: UnreconciledRow[];
  futureDated: TransactionListRow[];
  holding: HoldingRow[];
  statementBalance: StatementBalanceRow[];
  belowZero: BelowZeroRow[];
  noLongerAgree: NoLongerAgreeRow[];
  statementOverride: StatementOverrideRow[];
  transferOneSide: TransferOneSideRow[];
  /** What the transfer check set aside: not yet checkable, corrected, skipped. */
  transferSummary: TransferSummary;
  /** Transfers booked through income, an expense or a loan, grouped by how each side was booked. */
  transferThrough: TransferThroughGroup[];
  roundJournal: RoundJournalRow[];
  noAttachment: NoAttachmentRow[];
  duplicateNames: DuplicateNameGroup[];
  /** The sizes the 3.0.46 checks ran at, in minor units. */
  thresholds: ReviewThresholds;
}

export type { DuplicateNameGroup, LineBooking, NoAttachmentRow, RoundJournalRow, TransferThroughGroup };
export { documentKey };

/**
 * The reference a duplicate is judged by, keyed on the entry that produced it.
 *
 * Joined on the journal entry's own id, which a payment records directly.
 *
 * **Not** joined on document numbers. A payment's number and its entry's number
 * come from separate sequences — `PMT-` and `BP-` against `JE-` — so matching
 * those two strings finds nothing at all. The failure would be silent and
 * expensive: every payment's reference would fall back to blank, and two
 * unrelated payments alike in date, party, accounts and amount would be reported
 * as a double posting.
 */
function referencesByEntry(
  payments: readonly ExceptionPaymentRef[],
): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of payments) {
    const reference = p.reference.trim();
    if (p.journalEntryId !== null && reference !== "") out.set(p.journalEntryId, reference);
  }
  return out;
}

/** Run all seventeen. Nothing here reads a clock, a database or a file. */
export function buildExceptionReport(input: ExceptionReportInput): ExceptionReport {
  const thresholds = input.thresholds ?? reviewThresholds(DEFAULT_REVIEW_THRESHOLDS, 2);
  // A 3.0.46 check that could not read its data finds nothing rather than
  // something: half its data would make it ask about rows that are fine.
  const ran = (check: CheckKey) => !input.unavailable.includes(check);
  const transferThrough = ran("transferThrough")
    ? transfersBookedThrough({
        lines: input.bankLines ?? [],
        postings: input.linePostings ?? [],
        banks: input.bankAccounts,
        chart: input.chart ?? [],
        from: input.from ?? "0000-01-01",
        to: input.to,
        floorMinor: thresholds.transferFloorMinor,
      })
    : [];
  const roundJournal = ran("roundJournal")
    ? roundNumberJournals(input.manualJournalLines ?? [], input.reversedEntryIds ?? new Set(), thresholds.roundJournalMinor, thresholds.roundMinor)
    : [];
  const noAttachment = ran("noAttachment")
    ? documentsWithoutAttachment(input.documents ?? [], input.attachedDocuments ?? new Set(), thresholds.noAttachmentMinor)
    : [];
  const duplicateNames = ran("duplicateNames") ? duplicatePartyNames(input.customers ?? [], input.vendors ?? []) : [];

  const balanceByAccountId = new Map<string, number>(
    input.accounts.map((a) => [a.accountId, signedBalance(a)]),
  );

  const duplicates = duplicateEntries(
    input.entriesInRange,
    referencesByEntry(input.paymentReferences),
  );
  const checkNumberClashes = duplicateCheckNumbers(input.paymentReferences);
  // Without the standing nothing can be said about how old a balance is, and a
  // balance listed on a guess would count as a question the check never asked.
  const clearing = input.unavailable.includes("clearing")
    ? []
    : clearingAccountsNotEmptied(input.accounts, input.clearingStanding ?? [], input.to);
  const wrongWay = wrongWayBalances(input.accounts);
  const incomeNoCost = yearsWithIncomeAndNoCost(input.yearTotals, input.entryCountByYear);
  const unreconciled = unreconciledBankAccounts(input.bankAccounts, balanceByAccountId, input.to, input.bankStanding ?? []);
  const futureDated = futureDatedEntries(input.entriesAfterToday, input.today);
  const holding = holdingAccounts(input.accounts);
  const statementBalance = statementBalanceRows(input.statementAlerts ?? []);
  const belowZero = belowZeroRows(input.statementAlerts ?? []);
  const noLongerAgree = input.unavailable.includes("noLongerAgree")
    ? []
    : reconciliationsNoLongerAgreeing(input.bankAccounts, input.reconciliationChanges ?? [], input.to);
  const transfers = input.unavailable.includes("transferOneSide")
    ? { rows: [], summary: { notYetCheckable: 0, corrected: [], skipped: 0 } }
    : transfersClearedOnOneSide(input.bankAccounts, input.transferRows ?? [], input.today);
  const statementOverride = input.unavailable.includes("statementOverride")
    ? []
    : openStatementOverrides(input.statementOverrides ?? [], input.bankAccounts, input.timeZone ?? DEFAULT_TIME_ZONE);

  return {
    entriesExamined: input.entriesInRange.length,
    questionsRaised:
      duplicates.length +
      checkNumberClashes.length +
      clearing.length +
      wrongWay.length +
      incomeNoCost.length +
      unreconciled.length +
      futureDated.length +
      holding.length +
      statementBalance.length +
      belowZero.length +
      noLongerAgree.length +
      statementOverride.length +
      transfers.rows.length +
      transferThroughCount(transferThrough) +
      roundJournal.length +
      noAttachment.length +
      duplicateNames.length,
    checksRun: CHECK_COUNT,
    unavailable: [...input.unavailable],
    unavailableReasons: { ...(input.unavailableReasons ?? {}) },
    duplicates,
    checkNumberClashes,
    clearing,
    wrongWay,
    incomeNoCost,
    unreconciled,
    futureDated,
    holding,
    statementBalance,
    belowZero,
    noLongerAgree,
    statementOverride,
    transferOneSide: transfers.rows,
    transferSummary: transfers.summary,
    transferThrough,
    roundJournal,
    noAttachment,
    duplicateNames,
    thresholds,
  };
}

/** How a side of a booked-through transfer is named in a sentence: its entry, or that it waits. */
function bookingPhrase(booking: LineBooking): string {
  return booking.kind === "waiting" ? "not yet categorized" : booking.entryNumber;
}

/**
 * A booked-through transfer as one sentence, for the export:
 * "Example Checking (JE-000412) to Example Savings (JE-000413), 1 day apart, confirmation Q7M2K9Z4W."
 */
export function transferThroughSentence(row: TransferThroughGroup["rows"][number]): string {
  const apart = row.daysApart === 0 ? "the same day" : `${plural(row.daysApart, "day")} apart`;
  const reference = row.sharedReference ? `, confirmation ${row.sharedReference}` : "";
  return `${row.out.accountName} (${bookingPhrase(row.out.booking)}) to ${row.in.accountName} (${bookingPhrase(row.in.booking)}), ${apart}${reference}.`;
}

/** "Bill BILL-0007", "Expense EXP-0031": how a document without a file is named. */
export function documentLabel(row: Pick<ReviewDocument, "kind" | "number">): string {
  return `${row.kind === "bill" ? "Bill" : "Expense"} ${row.number ?? ""}`.trim();
}

/* ---------------------------------------------------------------- export */

export interface ExceptionSheetMeta {
  companyName: string;
  currencyCode: string;
  decimals: number;
  from: string;
  to: string;
}

type SheetRow = ReportExportSheet["rows"][number];

/**
 * The report as one table, for PDF, Excel and CSV.
 *
 * Every check appears, including the ones with nothing to say. A printed
 * Exception Report is the record that somebody looked, so "Nothing found" and
 * "Could not run" are rows of it — and they must stay two different rows,
 * because the second one means the books still need a look.
 */
export function exceptionReportSheet(report: ExceptionReport, meta: ExceptionSheetMeta): ReportExportSheet {
  const money = (minor: number) => fromMinor(minor, meta.decimals);
  // The screen formats its sentences the same way, so the two read alike.
  const sentenceMoney: Money = (minor) => formatMoney(minor, meta.currencyCode, meta.decimals);
  const rows: SheetRow[] = [];
  const entryRow = (check: CheckKey, e: TransactionListRow): SheetRow => ({
    check: CHECK_LABEL[check],
    date: e.entryDate,
    type: `${sourceLabel(e.sourceType)} ${e.entryNumber}`,
    name: entryDisplayName(e),
    account: e.categoryLabel ?? "",
    amount: money(e.amountMinor),
  });

  const add = (check: CheckKey, found: SheetRow[]) => {
    if (report.unavailable.includes(check)) {
      const reason = report.unavailableReasons?.[check];
      rows.push({ check: CHECK_LABEL[check], date: "", type: "", name: reason ? `Could not run: ${reason}` : "Could not run", account: "", amount: null });
    } else if (found.length === 0) {
      rows.push({ check: CHECK_LABEL[check], date: "", type: "", name: "Nothing found", account: "", amount: null });
    } else {
      rows.push(...found);
    }
  };

  add("duplicates", report.duplicates.flatMap((g) => g.entries.map((e) => entryRow("duplicates", e))));
  add(
    "checkNumber",
    report.checkNumberClashes.flatMap((c) =>
      c.payments.map((p) => ({
        check: CHECK_LABEL.checkNumber,
        date: p.paymentDate,
        type: paymentRefLabel(p),
        name: p.partyName,
        account: `${c.accountName}, number ${c.reference}`,
        amount: money(p.amountMinor),
      })),
    ),
  );
  add(
    "clearing",
    report.clearing.map((c) => {
      const view = clearingSentences(c, meta.to, sentenceMoney);
      return {
        check: CHECK_LABEL.clearing,
        date: c.standing.openOldestDate ?? "",
        type: c.leftStanding ? LEFT_STANDING : "Clearing",
        // Both sentences the screen shows, Open items then Last movement.
        name: [view.composition, view.idle].filter(Boolean).join(" · "),
        account: `${c.accountCode} ${c.name}`,
        amount: money(c.balanceMinor),
      };
    }),
  );
  add(
    "wrongWay",
    report.wrongWay.map((w) => ({
      check: CHECK_LABEL.wrongWay,
      date: meta.to,
      type: ACCOUNT_TYPE_LABEL[w.accountType],
      name: "",
      account: `${w.accountCode} ${w.name}`,
      amount: money(w.balanceMinor),
    })),
  );
  add(
    "incomeNoCost",
    report.incomeNoCost.map((y) => ({
      check: CHECK_LABEL.incomeNoCost,
      date: y.year,
      type: "Income",
      name: y.entryCount === null ? "" : plural(y.entryCount, "entry", "entries"),
      account: "",
      amount: money(y.incomeMinor),
    })),
  );
  add(
    "unreconciled",
    report.unreconciled.map((u) => ({
      check: CHECK_LABEL.unreconciled,
      date: u.lastReconciledDate ?? "never",
      type: "Last reconciled",
      name:
        u.sinceCount === null
          ? ""
          : u.sinceCount === 0
            ? "Nothing since"
            : `${plural(u.sinceCount, "entry", "entries")} since`,
      account: u.accountName,
      amount: money(u.balanceMinor),
    })),
  );
  add("futureDated", report.futureDated.map((e) => entryRow("futureDated", e)));
  add(
    "holding",
    report.holding.map((h) => ({
      check: CHECK_LABEL.holding,
      date: meta.to,
      type: "Balance",
      name: "",
      account: `${h.accountCode} ${h.name}`,
      amount: money(h.balanceMinor),
    })),
  );
  add(
    "statementBalance",
    report.statementBalance.map((r) => ({
      check: CHECK_LABEL.statementBalance,
      date: "",
      ...statementBalanceSheetText(r),
      account: r.accountName,
      amount: money(r.totalMinor),
    })),
  );
  add(
    "belowZero",
    report.belowZero.map((r) => ({
      check: CHECK_LABEL.belowZero,
      date: r.worstDate ?? "",
      ...belowZeroSheetText(r, (minor) => money(minor).toFixed(meta.decimals)),
      account: r.accountName,
      amount: money(r.nowMinor),
    })),
  );
  add(
    "noLongerAgree",
    report.noLongerAgree.map((r) => ({
      check: CHECK_LABEL.noLongerAgree,
      date: r.statementEndingDate,
      type: "Changed after sign-off",
      name: reconciliationChangeSentences(r, sentenceMoney).join(" "),
      account: r.accountName,
      amount: null,
    })),
  );

  add(
    "statementOverride",
    report.statementOverride.map((r) => ({
      check: CHECK_LABEL.statementOverride,
      date: r.importedDay,
      type: "Imported out of balance",
      name: statementOverrideSentence(r, sentenceMoney),
      account: r.accountName,
      amount: money(r.outByMinor),
    })),
  );

  add(
    "transferOneSide",
    report.transferOneSide.map((r) => ({
      check: CHECK_LABEL.transferOneSide,
      date: r.entryDate,
      type: "Cleared on one side only",
      name: transferOneSideSentence(r),
      account: r.openAccountName,
      amount: money(r.amountMinor),
    })),
  );

  add(
    "transferThrough",
    report.transferThrough.flatMap((g) =>
      g.rows.map((r) => ({
        check: CHECK_LABEL.transferThrough,
        date: r.out.date,
        type: "Transfer",
        name: transferThroughSentence(r),
        account: `Out: ${g.outLabel}; in: ${g.inLabel}`,
        amount: money(r.amountMinor),
      })),
    ),
  );

  add(
    "roundJournal",
    report.roundJournal.map((r) => ({
      check: CHECK_LABEL.roundJournal,
      date: r.entryDate,
      type: `Journal entry ${r.entryNumber}`,
      name: r.description,
      account: r.accounts.join(" / "),
      amount: money(r.amountMinor),
    })),
  );

  add(
    "noAttachment",
    report.noAttachment.map((r) => ({
      check: CHECK_LABEL.noAttachment,
      date: r.date,
      type: documentLabel(r),
      name: r.partyName,
      account: "No document attached",
      amount: money(r.totalMinor),
    })),
  );

  add(
    "duplicateNames",
    report.duplicateNames.flatMap((g) =>
      g.parties.map((p) => ({
        check: CHECK_LABEL.duplicateNames,
        date: "",
        type: g.kind === "customer" ? "Customer" : "Vendor",
        name: p.isActive ? p.name : `${p.name} (inactive)`,
        account: `Entered ${plural(g.parties.length, "time")}`,
        amount: null,
      })),
    ),
  );

  return {
    fileName: sanitizeExportFileName(`exception-report-${meta.from}-to-${meta.to}`),
    companyName: meta.companyName,
    title: "Exception Report",
    subtitle: `${formatDateRange(meta.from, meta.to)} · Accrual basis`,
    currencyCode: meta.currencyCode,
    columns: [
      { key: "check", header: "Check", width: 34 },
      { key: "date", header: "Date", width: 12 },
      { key: "type", header: "Type", width: 20 },
      { key: "name", header: "Name", width: 30 },
      { key: "account", header: "Account", width: 30 },
      { key: "amount", header: "Amount", kind: "money", width: 14 },
    ],
    rows,
  };
}
