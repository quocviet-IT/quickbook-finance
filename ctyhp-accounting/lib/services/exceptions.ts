import { DEFAULT_TIME_ZONE } from "@/lib/domain/default-time-zone";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  overBudgetAccounts,
  type AttentionChecks,
  type AttentionKey,
  type OverBudgetRow,
  type RecurringDueRow,
} from "@/lib/domain/dashboard-needs";
import { fiscalMonths, fiscalYearForDate } from "@/lib/domain/fiscal";
import { getBudgetAccountAmounts } from "@/lib/services/budgets";
import { expectedBackupDate } from "@/lib/domain/backup-schedule";
import {
  buildExceptionReport,
  DEFAULT_REVIEW_THRESHOLDS,
  documentKey,
  futureDatedEntries,
  holdingAccounts,
  journalReferenceRows,
  reconciliationsNoLongerAgreeing,
  REVIEW_CHECKS,
  reviewThresholds,
  signedBalance,
  unreconciledBankAccounts,
  yearTotalsFromMonthly,
  yearsWithIncomeAndNoCost,
  type CheckKey,
  type ExceptionAccount,
  type ExceptionBankAccount,
  type ExceptionPaymentRef,
  type ExceptionReport,
  type ReviewThresholdUnits,
} from "@/lib/domain/exceptions";
import {
  TRANSFER_WINDOW_DAYS,
  transferPairs,
  type ReviewBankLine,
  type ReviewChartAccount,
  type ReviewDocument,
  type ReviewJournalLine,
  type ReviewLinePosting,
  type ReviewParty,
} from "@/lib/domain/exception-review-checks";
import type { AccountType } from "@/lib/domain/accounts";
import { hasPermission } from "@/lib/services/access";
import { listCurrencies } from "@/lib/services/reference";
import type { AccountRow } from "@/lib/db/types";
import type { LedgerBalance } from "@/lib/domain/reports";
import type { TransactionListRow } from "@/lib/domain/transaction-list";
import { listAccounts } from "@/lib/services/accounts";
import { listBankAccounts, type BankAccountWithGl } from "@/lib/services/banking";
import type { BankStanding } from "@/lib/domain/bank-standing";
import { getBankStanding } from "@/lib/services/bank-standing";
import { getReconciliationChanges } from "@/lib/services/reconciliation-changes";
import { getTransferRows } from "@/lib/services/transfer-legs";
import type { ReconciliationChange } from "@/lib/domain/reconciliation-changes";
import type { TransferRow } from "@/lib/domain/transfer-legs";
import type { ClearingStanding } from "@/lib/domain/clearing-accounts";
import { getClearingStanding } from "@/lib/services/clearing-accounts";
import { listStatementOverrides } from "@/lib/services/statement-overrides";
import { getCurrentCompanySettings } from "@/lib/services/company";
import type { NamedStatementOverride } from "@/lib/domain/statement-overrides";
import { getAllStatementAlerts } from "@/lib/services/statement-alerts";
import type { BankAccountAlerts } from "@/lib/domain/statement-alerts";
import {
  getLedgerBalances,
  getMonthlyLedgerBalances,
  getTransactionList,
} from "@/lib/services/reports";

/**
 * Reading what the Exception Report needs.
 *
 * Every call in this file is a read. There is no insert, update, delete or
 * posting RPC here, and there must never be one: the report is designed to be
 * safe to run on live books at any time, including inside a closed period.
 */
export class ExceptionsError extends Error {}

/**
 * How many rows PostgREST will return before it stops and says nothing.
 *
 * Measured on a real company in `transaction-import-preview.ts`: 1,466 rows
 * in a table, 1,000 visible, 466 invisible, with no error reported. Every
 * select in this file that could plausibly cross that line is paged past it,
 * following the same pattern as `existingHashes` there and `readTable` in
 * `company-export.ts`.
 */
const PAGE = 1000;

/**
 * Run one read; if it fails, record which checks lose their data and carry on.
 *
 * Seven working checks are worth more than a blank page, and a reader must be
 * told which one is missing rather than left to read "nothing found" as an
 * answer. Failures are collected into `failed`, which the report carries.
 */
async function readOr<T>(
  failed: CheckKey[],
  checks: readonly CheckKey[],
  fallback: T,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch {
    for (const c of checks) if (!failed.includes(c)) failed.push(c);
    return fallback;
  }
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole months from `from` to `to` inclusive, which is what the RPC counts back. */
function monthSpan(from: string, to: string): number {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return Math.max((ty - fy) * 12 + (tm - fm) + 1, 1);
}

/** The latest completed statement date for each bank account, read in pages. */
async function lastReconciledByBankAccount(
  sb: SupabaseClient,
): Promise<Map<string, string>> {
  const latest = new Map<string, string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("acc_statement_reconciliation")
      .select("bank_account_id,statement_ending_date")
      .eq("status", "completed")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new ExceptionsError(error.message);
    const rows = (data ?? []) as { bank_account_id: string; statement_ending_date: string }[];
    for (const r of rows) {
      const seen = latest.get(r.bank_account_id);
      if (!seen || r.statement_ending_date > seen) latest.set(r.bank_account_id, r.statement_ending_date);
    }
    if (rows.length < PAGE) return latest;
  }
}

/** The earliest or latest posted entry's date. */
async function edgeEntryDate(sb: SupabaseClient, ascending: boolean): Promise<string | null> {
  const { data, error } = await sb
    .from("acc_journal_entry")
    .select("entry_date")
    .eq("status", "posted")
    .order("entry_date", { ascending })
    .limit(1);
  if (error) throw new ExceptionsError(error.message);
  const rows = (data ?? []) as { entry_date: string }[];
  return rows.length > 0 ? String(rows[0].entry_date).slice(0, 10) : null;
}

/** The earliest posted entry, which is where the per-year check has to start. */
function earliestEntryDate(sb: SupabaseClient): Promise<string | null> {
  return edgeEntryDate(sb, true);
}

/**
 * The first and last posted entry, which the period picker needs: "All dates"
 * runs between them, and "Last 3 years" counts back from the last.
 */
export async function postedEntryDateSpan(
  sb: SupabaseClient,
): Promise<{ first: string | null; last: string | null }> {
  const [first, last] = await Promise.all([edgeEntryDate(sb, true), edgeEntryDate(sb, false)]);
  return { first, last };
}

/**
 * Posted entries in each of the given calendar years, up to `to`.
 *
 * Only the years the income check flags are counted — usually none, rarely
 * more than two — so this costs a head count per flagged year and nothing when
 * the books are in order.
 */
async function entriesPerYear(
  sb: SupabaseClient,
  years: readonly string[],
  to: string,
): Promise<Map<string, number>> {
  const counts = await Promise.all(
    years.map(async (year) => {
      const end = `${year}-12-31` < to ? `${year}-12-31` : to;
      const { count, error } = await sb
        .from("acc_journal_entry")
        .select("id", { count: "exact", head: true })
        .eq("status", "posted")
        .gte("entry_date", `${year}-01-01`)
        .lte("entry_date", end);
      if (error) throw new ExceptionsError(error.message);
      return [year, count ?? 0] as const;
    }),
  );
  return new Map(counts);
}

const named = (v: unknown): string => (v as { name?: string } | null)?.name ?? "";

/**
 * Every customer payment carrying a reference, read in pages.
 *
 * Past a thousand rows, an unpaged read fell silently back to blank
 * references for everything past the cut — and the duplicates check then
 * reported two genuinely different payments, with different check numbers,
 * as a double posting. Ordered by `id` so a page boundary cannot land in the
 * middle of an arbitrary, undeclared order and drop rows a second read would
 * have seen.
 */
async function customerPaymentReferences(sb: SupabaseClient): Promise<ExceptionPaymentRef[]> {
  const out: ExceptionPaymentRef[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("acc_payment")
      .select("id,payment_number,journal_entry_id,payment_date,reference,amount_minor,deposit_account_id,acc_customer(name),acc_account(name)")
      .not("reference", "is", null)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new ExceptionsError(error.message);
    const rows = (data ?? []) as Record<string, unknown>[];
    for (const r of rows) {
      out.push({
        paymentId: r.id as string,
        kind: "customer",
        paymentNumber: (r.payment_number as string | null) ?? null,
        journalEntryId: (r.journal_entry_id as string | null) ?? null,
        paymentDate: r.payment_date as string,
        reference: (r.reference as string | null) ?? "",
        accountId: r.deposit_account_id as string,
        accountName: named(r.acc_account),
        partyName: named(r.acc_customer),
        amountMinor: Number(r.amount_minor),
      });
    }
    if (rows.length < PAGE) return out;
  }
}

/** Every vendor (check) payment carrying a reference, read in pages. Same reasoning as above. */
async function vendorPaymentReferences(sb: SupabaseClient): Promise<ExceptionPaymentRef[]> {
  const out: ExceptionPaymentRef[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("acc_bill_payment")
      .select("id,payment_number,journal_entry_id,payment_date,reference,amount_minor,payment_account_id,acc_vendor(name),acc_account(name)")
      .not("reference", "is", null)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new ExceptionsError(error.message);
    const rows = (data ?? []) as Record<string, unknown>[];
    for (const r of rows) {
      out.push({
        paymentId: r.id as string,
        kind: "vendor",
        paymentNumber: (r.payment_number as string | null) ?? null,
        journalEntryId: (r.journal_entry_id as string | null) ?? null,
        paymentDate: r.payment_date as string,
        reference: (r.reference as string | null) ?? "",
        accountId: r.payment_account_id as string,
        accountName: named(r.acc_account),
        partyName: named(r.acc_vendor),
        amountMinor: Number(r.amount_minor),
      });
    }
    if (rows.length < PAGE) return out;
  }
}

/**
 * Every posted manual journal entry carrying a reference, once per bank or
 * card account it moves money through (2.98).
 *
 * A check written by hand and keyed as a journal entry carries its number in
 * the entry's reference, and the check-number scan read only payments: the
 * same check keyed once as a journal and once as a bill payment went unseen.
 * An entry since reversed is left out, as its reversal undid it, and so is a
 * reversal itself, which carries no reference of its own.
 */
async function journalReferences(sb: SupabaseClient): Promise<ExceptionPaymentRef[]> {
  const [lines, links] = await Promise.all([
    (async () => {
      const out: Record<string, unknown>[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await sb
          .from("acc_journal_line")
          .select(
            "id,journal_entry_id,account_id,debit_minor,credit_minor," +
              "acc_account!inner(name,account_type)," +
              "acc_journal_entry!inner(entry_number,entry_date,description,source_ref,source_type,status)",
          )
          .eq("acc_journal_entry.source_type", "manual")
          .eq("acc_journal_entry.status", "posted")
          .not("acc_journal_entry.source_ref", "is", null)
          .in("acc_account.account_type", ["bank", "credit_card"])
          .order("id")
          .range(from, from + PAGE - 1);
        if (error) throw new ExceptionsError(error.message);
        const rows = (data ?? []) as unknown as Record<string, unknown>[];
        out.push(...rows);
        if (rows.length < PAGE) return out;
      }
    })(),
    sb.from("acc_journal_reversal_link").select("original_entry_id"),
  ]);
  if (links.error) throw new ExceptionsError(links.error.message);
  const reversed = new Set((links.data ?? []).map((l) => l.original_entry_id as string));
  return journalReferenceRows(lines, reversed);
}

/**
 * Every payment, and every manual journal entry, carrying the reference a
 * statement is reconciled by.
 *
 * `acc_account` needs no disambiguating hint: each of the two payment tables
 * has exactly one foreign key to it (`deposit_account_id`, `payment_account_id`).
 */
async function paymentReferences(sb: SupabaseClient): Promise<ExceptionPaymentRef[]> {
  const [customer, vendor, journal] = await Promise.all([
    customerPaymentReferences(sb),
    vendorPaymentReferences(sb),
    journalReferences(sb),
  ]);
  return [...customer, ...vendor, ...journal];
}

/* -------------------------------------------------- the 3.0.46 checks' reads */

/** How many ids go in one `in` filter, so a request line stays well inside what a server accepts. */
const ID_CHUNK = 150;

function chunks<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** The base currency's decimals, which turn the thresholds' whole units into minor units. */
async function baseDecimals(sb: SupabaseClient): Promise<number> {
  const currencies = await listCurrencies(sb);
  const base = currencies.find((c) => c.is_base) ?? currencies[0];
  if (!base) throw new ExceptionsError("No base currency is configured");
  return base.decimal_places;
}

/** The chart's types and clearing marks, by which the transfer check judges a booking. */
async function chartTypes(sb: SupabaseClient): Promise<ReviewChartAccount[]> {
  const out: ReviewChartAccount[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from("acc_account").select("id,account_type,is_clearing").order("id").range(from, from + PAGE - 1);
    if (error) throw new ExceptionsError(error.message);
    const rows = (data ?? []) as { id: string; account_type: AccountType; is_clearing: boolean | null }[];
    for (const r of rows) out.push({ id: r.id, accountType: r.account_type, isClearing: Boolean(r.is_clearing) });
    if (rows.length < PAGE) return out;
  }
}

/**
 * Bank lines from the floor up, dated between `from` and `to`, not pending at
 * the bank and not withdrawn by it. Lines below the floor are never paired, so
 * they are not read.
 */
async function bankLinesBetween(sb: SupabaseClient, from: string, to: string, floorMinor: number): Promise<ReviewBankLine[]> {
  const out: ReviewBankLine[] = [];
  for (let start = 0; ; start += PAGE) {
    const { data, error } = await sb
      .from("acc_bank_transaction")
      .select("id,bank_account_id,txn_date,description,amount_minor,status")
      .eq("pending", false)
      .is("provider_removed_at", null)
      .gte("txn_date", from)
      .lte("txn_date", to)
      .or(`amount_minor.gte.${floorMinor},amount_minor.lte.${-floorMinor}`)
      .order("id")
      .range(start, start + PAGE - 1);
    if (error) throw new ExceptionsError(error.message);
    const rows = (data ?? []) as Record<string, unknown>[];
    for (const r of rows) {
      out.push({
        id: r.id as string,
        bankAccountId: r.bank_account_id as string,
        date: String(r.txn_date).slice(0, 10),
        description: (r.description as string | null) ?? "",
        amountMinor: Number(r.amount_minor),
        status: r.status as ReviewBankLine["status"],
      });
    }
    if (rows.length < PAGE) return out;
  }
}

/** Where each of these bank lines was booked, read for the given lines only. */
async function postingsFor(sb: SupabaseClient, lineIds: readonly string[]): Promise<ReviewLinePosting[]> {
  const out: ReviewLinePosting[] = [];
  for (const ids of chunks(lineIds, ID_CHUNK)) {
    for (let start = 0; ; start += PAGE) {
      const { data, error } = await sb
        .rpc("acc_bank_transaction_postings", { p_bank_account_id: null })
        .in("bank_transaction_id", ids)
        .order("bank_transaction_id")
        .order("journal_entry_id")
        .order("account_id")
        .range(start, start + PAGE - 1);
      if (error) throw new ExceptionsError(error.message);
      const rows = (data ?? []) as Record<string, unknown>[];
      for (const r of rows) {
        out.push({
          bankTransactionId: r.bank_transaction_id as string,
          journalEntryId: r.journal_entry_id as string,
          entryNumber: (r.entry_number as string | null) ?? "",
          accountId: r.account_id as string,
          accountCode: (r.account_code as string | null) ?? "",
          accountName: (r.account_name as string | null) ?? "",
        });
      }
      if (rows.length < PAGE) break;
    }
  }
  return out;
}

/** Every customer, or every vendor, active or not: an inactive twin still splits the history. */
async function partiesOf(sb: SupabaseClient, table: "acc_customer" | "acc_vendor"): Promise<ReviewParty[]> {
  const out: ReviewParty[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from(table).select("id,name,is_active").order("id").range(from, from + PAGE - 1);
    if (error) throw new ExceptionsError(error.message);
    const rows = (data ?? []) as { id: string; name: string | null; is_active: boolean | null }[];
    for (const r of rows) out.push({ id: r.id, name: r.name ?? "", isActive: r.is_active !== false });
    if (rows.length < PAGE) return out;
  }
}

/** The lines of every posted manual journal entry dated in the period, with each line's account. */
async function manualJournalLines(sb: SupabaseClient, from: string, to: string): Promise<ReviewJournalLine[]> {
  const out: ReviewJournalLine[] = [];
  for (let start = 0; ; start += PAGE) {
    const { data, error } = await sb
      .from("acc_journal_line")
      .select(
        "id,journal_entry_id,account_id,debit_minor," +
          "acc_account!inner(name,account_type,is_clearing)," +
          "acc_journal_entry!inner(entry_number,entry_date,description,source_type,status)",
      )
      .eq("acc_journal_entry.source_type", "manual")
      .eq("acc_journal_entry.status", "posted")
      .gte("acc_journal_entry.entry_date", from)
      .lte("acc_journal_entry.entry_date", to)
      .order("id")
      .range(start, start + PAGE - 1);
    if (error) throw new ExceptionsError(error.message);
    const rows = (data ?? []) as unknown as Record<string, unknown>[];
    for (const r of rows) {
      const account = (r.acc_account ?? {}) as { name?: string; account_type?: AccountType; is_clearing?: boolean | null };
      const entry = (r.acc_journal_entry ?? {}) as { entry_number?: string; entry_date?: string; description?: string | null };
      out.push({
        entryId: r.journal_entry_id as string,
        entryNumber: entry.entry_number ?? "",
        entryDate: String(entry.entry_date ?? "").slice(0, 10),
        description: (entry.description ?? "").trim(),
        accountId: r.account_id as string,
        accountName: account.name ?? "",
        accountType: (account.account_type ?? "expense") as AccountType,
        isClearing: Boolean(account.is_clearing),
        debitMinor: Number(r.debit_minor ?? 0),
      });
    }
    if (rows.length < PAGE) return out;
  }
}

/** Entries a reversal undid, and the reversals: neither is a round figure anybody chose. */
async function reversalEntryIds(sb: SupabaseClient): Promise<Set<string>> {
  const out = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("acc_journal_reversal_link")
      .select("original_entry_id,reversal_entry_id")
      .order("original_entry_id")
      .range(from, from + PAGE - 1);
    if (error) throw new ExceptionsError(error.message);
    const rows = (data ?? []) as { original_entry_id: string; reversal_entry_id: string }[];
    for (const r of rows) {
      out.add(r.original_entry_id);
      out.add(r.reversal_entry_id);
    }
    if (rows.length < PAGE) return out;
  }
}

/** Posted bills and expenses dated in the period, from the threshold up, with their vendor. */
async function documentsFrom(sb: SupabaseClient, from: string, to: string, thresholdMinor: number): Promise<ReviewDocument[]> {
  const read = async (kind: ReviewDocument["kind"]): Promise<ReviewDocument[]> => {
    const out: ReviewDocument[] = [];
    for (let start = 0; ; start += PAGE) {
      const query =
        kind === "bill"
          ? sb
              .from("acc_bill")
              .select("id,bill_number,bill_date,total_minor,status,journal_entry_id,acc_vendor(name)")
              .in("status", ["open", "partial", "paid"])
              .gte("bill_date", from)
              .lte("bill_date", to)
          : sb
              .from("acc_expense")
              .select("id,expense_number,expense_date,total_minor,status,journal_entry_id,acc_vendor(name)")
              .eq("status", "posted")
              .gte("expense_date", from)
              .lte("expense_date", to);
      const { data, error } = await query.gte("total_minor", thresholdMinor).order("id").range(start, start + PAGE - 1);
      if (error) throw new ExceptionsError(error.message);
      const rows = (data ?? []) as Record<string, unknown>[];
      for (const r of rows) {
        out.push({
          kind,
          id: r.id as string,
          number: ((kind === "bill" ? r.bill_number : r.expense_number) as string | null) ?? null,
          date: String(kind === "bill" ? r.bill_date : r.expense_date).slice(0, 10),
          partyName: named(r.acc_vendor),
          totalMinor: Number(r.total_minor),
          journalEntryId: (r.journal_entry_id as string | null) ?? null,
          status: r.status as string,
        });
      }
      if (rows.length < PAGE) return out;
    }
  };
  const [bills, expenses] = await Promise.all([read("bill"), read("expense")]);
  return [...bills, ...expenses];
}

/** Which of these documents carry an active attachment, by `documentKey`. */
async function attachedTo(sb: SupabaseClient, documents: readonly ReviewDocument[]): Promise<Set<string>> {
  const out = new Set<string>();
  const byKind = (["bill", "expense"] as const).map((kind) => [kind, documents.filter((d) => d.kind === kind).map((d) => d.id)] as const);
  for (const [kind, ids] of byKind) {
    for (const part of chunks(ids, ID_CHUNK)) {
      const { data, error } = await sb
        .from("acc_document_attachment")
        .select("entity_type,entity_id")
        .eq("status", "active")
        .eq("entity_type", kind)
        .in("entity_id", part);
      if (error) throw new ExceptionsError(error.message);
      for (const r of (data ?? []) as { entity_type: ReviewDocument["kind"]; entity_id: string }[]) out.add(documentKey(r.entity_type, r.entity_id));
    }
  }
  return out;
}

/** Said in place of "could not run" when the reader's role, not a failed read, keeps the check from its data. */
export const NO_DOCUMENTS_PERMISSION = "your role cannot see attached documents, so this check cannot tell which have one";

/** Said for the 3.0.46 checks where a caller asked for the report without them. */
const LEFT_OUT = "left out of this summary";

/** What the 3.0.46 checks add to the report's input. */
type ReviewInput = Pick<
  Parameters<typeof buildExceptionReport>[0],
  | "chart"
  | "bankLines"
  | "linePostings"
  | "customers"
  | "vendors"
  | "manualJournalLines"
  | "reversedEntryIds"
  | "documents"
  | "attachedDocuments"
  | "thresholds"
>;

/**
 * Everything the four 3.0.46 checks read. Each read failing tags only the
 * checks that stand on it; a role without `documents.read` leaves the
 * attachment check unavailable with that reason, because every document would
 * otherwise look as if it had nothing attached.
 */
async function readReviewInput(
  sb: SupabaseClient,
  from: string,
  to: string,
  banks: readonly ExceptionBankAccount[],
  units: ReviewThresholdUnits,
  unavailable: CheckKey[],
  reasons: Partial<Record<CheckKey, string>>,
  wanted: ReadonlySet<CheckKey>,
): Promise<ReviewInput> {
  /** A read for a check that was not asked for is not made, and its fallback stands. */
  const readFor = <T,>(checks: readonly CheckKey[], fallback: T, run: () => Promise<T>): Promise<T> => {
    const asked = checks.filter((check) => wanted.has(check));
    return asked.length === 0 ? Promise.resolve(fallback) : readOr(unavailable, asked, fallback, run);
  };
  const decimals = await readFor(["transferThrough", "roundJournal", "noAttachment"], 2, () => baseDecimals(sb));
  const thresholds = reviewThresholds(units, decimals);
  const [chart, lines, customers, vendors, journal, reversed, canSeeDocuments] = await Promise.all([
    readFor(["transferThrough"], [] as ReviewChartAccount[], () => chartTypes(sb)),
    readFor(["transferThrough"], [] as ReviewBankLine[], () =>
      bankLinesBetween(sb, addDays(from, -TRANSFER_WINDOW_DAYS), addDays(to, TRANSFER_WINDOW_DAYS), thresholds.transferFloorMinor),
    ),
    readFor(["duplicateNames"], [] as ReviewParty[], () => partiesOf(sb, "acc_customer")),
    readFor(["duplicateNames"], [] as ReviewParty[], () => partiesOf(sb, "acc_vendor")),
    readFor(["roundJournal"], [] as ReviewJournalLine[], () => manualJournalLines(sb, from, to)),
    readFor(["roundJournal"], new Set<string>(), () => reversalEntryIds(sb)),
    readFor(["noAttachment"], false, () => hasPermission(sb, "documents.read")),
  ]);
  if (wanted.has("noAttachment") && !canSeeDocuments && !unavailable.includes("noAttachment")) {
    unavailable.push("noAttachment");
    reasons.noAttachment = NO_DOCUMENTS_PERMISSION;
  }

  const pairedLines = transferPairs(lines, banks, thresholds.transferFloorMinor).flatMap((p) => [p.out.id, p.in.id]);
  const [linePostings, documents] = await Promise.all([
    pairedLines.length === 0
      ? Promise.resolve([] as ReviewLinePosting[])
      : readOr(unavailable, ["transferThrough"], [] as ReviewLinePosting[], () => postingsFor(sb, pairedLines)),
    !wanted.has("noAttachment") || unavailable.includes("noAttachment")
      ? Promise.resolve([] as ReviewDocument[])
      : readOr(unavailable, ["noAttachment"], [] as ReviewDocument[], () => documentsFrom(sb, from, to, thresholds.noAttachmentMinor)),
  ]);
  const attachedDocuments =
    documents.length === 0 || unavailable.includes("noAttachment")
      ? new Set<string>()
      : await readOr(unavailable, ["noAttachment"], new Set<string>(), () => attachedTo(sb, documents));

  return {
    chart,
    bankLines: lines,
    linePostings,
    customers,
    vendors,
    manualJournalLines: journal,
    reversedEntryIds: reversed,
    documents,
    attachedDocuments,
    thresholds,
  };
}

export interface ExceptionReportOptions {
  /**
   * Which of the four checks added in 3.0.46 to run: all of them (the
   * default, or true), none (false), or only those named. The Month-end close
   * checklist asks for the transfer check alone (3.0.47) rather than wait for
   * the reads of the other three. A check left out is unavailable, "left out
   * of this summary".
   */
  reviewChecks?: boolean | readonly CheckKey[];
  /** The sizes the reader chose for the round-figure and attachment checks, in whole units. */
  thresholds?: Partial<ReviewThresholdUnits>;
}

/**
 * The whole report.
 *
 * `today` is passed in rather than read here, so a caller — and a test — can
 * say what "today" means.
 */
export async function getExceptionReport(
  sb: SupabaseClient,
  from: string,
  to: string,
  today: string,
  options: ExceptionReportOptions = {},
): Promise<ExceptionReport> {
  const unavailable: CheckKey[] = [];
  const reasons: Partial<Record<CheckKey, string>> = {};
  /** The checks that read balances: without them there is nothing to judge. */
  const BALANCE_CHECKS: readonly CheckKey[] = ["clearing", "wrongWay", "holding", "unreconciled"];

  const [accountRows, balances, entriesInRange, entriesAfterToday, banks, lastReconciled, earliest] =
    await Promise.all([
      readOr(unavailable, BALANCE_CHECKS, [] as AccountRow[], () => listAccounts(sb)),
      readOr(unavailable, BALANCE_CHECKS, [] as LedgerBalance[], () =>
        getLedgerBalances(sb, null, to),
      ),
      readOr(unavailable, ["duplicates"], [] as TransactionListRow[], () =>
        getTransactionList(sb, from, to),
      ),
      readOr(unavailable, ["futureDated"], [] as TransactionListRow[], () =>
        getTransactionList(sb, addDays(today, 1), "9999-12-31"),
      ),
      // The two reconciliation-integrity checks name their accounts from this
      // list, so without it neither can say "nothing found". The 3.0.46
      // transfer check pairs lines only between the accounts on it.
      readOr(unavailable, ["unreconciled", "noLongerAgree", "transferOneSide", "transferThrough"], [] as BankAccountWithGl[], () => listBankAccounts(sb)),
      readOr(unavailable, ["unreconciled"], new Map<string, string>(), () =>
        lastReconciledByBankAccount(sb),
      ),
      readOr(unavailable, ["incomeNoCost"], null as string | null, () => earliestEntryDate(sb)),
    ]);

  const accountById = new Map(accountRows.map((a) => [a.id, a]));
  const accounts: ExceptionAccount[] = balances.map((b: LedgerBalance) => ({
    accountId: b.accountId,
    accountCode: b.accountCode,
    name: b.name,
    accountType: b.accountType,
    isContra: accountById.get(b.accountId)?.is_contra ?? false,
    isClearing: accountById.get(b.accountId)?.is_clearing ?? false,
    detailType: accountById.get(b.accountId)?.detail_type ?? null,
    debitBase: b.debitBase,
    creditBase: b.creditBase,
  }));

  const bankAccounts: ExceptionBankAccount[] = banks.map((b) => ({
    bankAccountId: b.id,
    accountId: b.account_id,
    accountName: b.account_name || b.bank_name,
    lastReconciledDate: lastReconciled.get(b.id) ?? null,
  }));

  const wanted: ReadonlySet<CheckKey> = new Set(
    options.reviewChecks === false
      ? []
      : Array.isArray(options.reviewChecks)
        ? REVIEW_CHECKS.filter((check) => (options.reviewChecks as readonly CheckKey[]).includes(check))
        : REVIEW_CHECKS,
  );
  for (const check of REVIEW_CHECKS) {
    if (wanted.has(check)) continue;
    if (!unavailable.includes(check)) unavailable.push(check);
    reasons[check] = LEFT_OUT;
  }
  const reviewUnits: ReviewThresholdUnits = { ...DEFAULT_REVIEW_THRESHOLDS, ...(options.thresholds ?? {}) };
  const reviewInput: Promise<ReviewInput> =
    wanted.size === 0
      ? Promise.resolve({})
      : readReviewInput(sb, from, to, bankAccounts, reviewUnits, unavailable, reasons, wanted);

  const [refs, byMonth, statementAlerts, bankStanding, clearingStanding, statementOverrides, timeZone, reconciliationChanges, transferRows, review] = await Promise.all([
    readOr(unavailable, ["checkNumber", "duplicates"], [] as ExceptionPaymentRef[], () => paymentReferences(sb)),
    readOr(unavailable, ["incomeNoCost"], new Map<string, LedgerBalance[]>(), () =>
      earliest === null
        ? Promise.resolve(new Map<string, LedgerBalance[]>())
        : getMonthlyLedgerBalances(sb, to, monthSpan(earliest, to)),
    ),
    // Both statement checks stand on the same read of every bank account's
    // lines, so when it fails neither can say "nothing found".
    readOr(unavailable, ["statementBalance", "belowZero"], [] as BankAccountAlerts[], () =>
      getAllStatementAlerts(sb),
    ),
    // The standing only adds the since figures to the "not agreed" rows,
    // which stand on balances, so they stay when it cannot be read.
    readOr(unavailable, [], [] as BankStanding[], () => getBankStanding(sb, to)),
    // Only the clearing check needs it: the balances above still stand, but
    // without the standing nothing can be said about how old they are.
    readOr(unavailable, ["clearing"], [] as ClearingStanding[], () => getClearingStanding(sb, to)),
    // The statements imported out of balance, and the company's time zone their
    // date and time are printed in: without either the check cannot say when.
    readOr(unavailable, ["statementOverride"], [] as NamedStatementOverride[], () => listStatementOverrides(sb)),
    readOr(unavailable, ["statementOverride"], DEFAULT_TIME_ZONE as string, async () => (await getCurrentCompanySettings(sb))?.time_zone || DEFAULT_TIME_ZONE),
    // What happened to each completed reconciliation after it was signed off.
    readOr(unavailable, ["noLongerAgree"], [] as ReconciliationChange[], () => getReconciliationChanges(sb)),
    // Both legs of every transfer between two bank accounts, and the evidence for an open one.
    readOr(unavailable, ["transferOneSide"], [] as TransferRow[], () => getTransferRows(sb)),
    // The four 3.0.46 checks, which tag their own failed reads.
    reviewInput,
  ]);

  const yearTotals = yearTotalsFromMonthly(byMonth);
  // A detail of the income check: if the
  // count cannot be read the check still stands, with its count left unknown.
  const entryCountByYear = await readOr(unavailable, [], new Map<string, number>(), () =>
    entriesPerYear(
      sb,
      yearsWithIncomeAndNoCost(yearTotals).map((y) => y.year),
      to,
    ),
  );

  return buildExceptionReport({
    from,
    to,
    today,
    accounts,
    clearingStanding,
    bankAccounts,
    yearTotals,
    entryCountByYear,
    entriesInRange,
    entriesAfterToday,
    paymentReferences: refs,
    statementAlerts,
    bankStanding,
    reconciliationChanges,
    transferRows,
    statementOverrides,
    timeZone,
    ...review,
    unavailable,
    unavailableReasons: reasons,
  });
}

/** The date of the company's latest snapshot, stored or skipped: either means that night was covered. */
async function latestBackupDate(sb: SupabaseClient): Promise<string | null> {
  const { data, error } = await sb.from("acc_backup").select("taken_at").order("taken_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new ExceptionsError(error.message);
  return (data?.taken_at as string | undefined) ?? null;
}

/**
 * Active recurring schedules dated before today that have not run (2.98).
 * Today's are left out: the nightly run may simply not have reached them yet.
 */
async function recurringDueBefore(sb: SupabaseClient, today: string): Promise<RecurringDueRow[]> {
  const { data, error } = await sb
    .from("acc_recurring_template")
    .select("name,next_run_date")
    .eq("status", "active")
    .lt("next_run_date", today)
    .order("next_run_date")
    .order("name");
  if (error) throw new ExceptionsError(error.message);
  return (data ?? []).map((row) => ({ name: row.name as string, nextRunDate: row.next_run_date as string }));
}

/**
 * Expense accounts already over this fiscal year's budget (2.98): spent from
 * the fiscal year's first day to today, against the budget to the end of this
 * month. Null when nothing is budgeted this fiscal year.
 */
async function overBudgetToday(sb: SupabaseClient, today: string): Promise<OverBudgetRow[] | null> {
  const settings = await getCurrentCompanySettings(sb);
  const startMonth = settings?.fiscal_year_start_month ?? 1;
  const months = fiscalMonths(fiscalYearForDate(today, startMonth), startMonth);
  const yearStart = months[0].start;
  const monthEnd = months.find((m) => m.start <= today && today <= m.end)?.end ?? months[months.length - 1].end;
  const [budget, actual] = await Promise.all([
    getBudgetAccountAmounts(sb, fiscalYearForDate(today, startMonth), yearStart, monthEnd),
    getLedgerBalances(sb, yearStart, today),
  ]);
  if (!budget.some((row) => row.amountMinor !== 0)) return null;
  return overBudgetAccounts(budget, actual);
}

/** Bank lines waiting on Bank Transactions: not yet posted to an account, not pending at the bank. */
async function waitingLineCount(sb: SupabaseClient): Promise<number> {
  const { count, error } = await sb
    .from("acc_bank_transaction")
    .select("id", { count: "exact", head: true })
    .eq("status", "unmatched")
    .eq("pending", false)
    .is("provider_removed_at", null);
  if (error) throw new ExceptionsError(error.message);
  return count ?? 0;
}

/**
 * The Dashboard's checks (2.88): the few the Exception Report makes that a
 * front door needs, from only the reads they stand on, so opening the Dashboard
 * does not run the whole report. The verdicts are the report's own functions.
 * A read that fails leaves its checks unavailable rather than clear.
 */
export async function getAttentionChecks(
  sb: SupabaseClient,
  today: string,
  /** backups: the person holds company.export, so may see the snapshots (2.90). */
  options: { backups?: boolean; now?: Date } = {},
): Promise<AttentionChecks> {
  const unavailable: AttentionKey[] = [];
  const settle = async <T,>(keys: readonly AttentionKey[], fallback: T, run: () => Promise<T>): Promise<T> => {
    try {
      return await run();
    } catch {
      for (const key of keys) if (!unavailable.includes(key)) unavailable.push(key);
      return fallback;
    }
  };
  const [accountRows, balances, banks, lastReconciled, changes, future, waitingLines, lastBackup, recurringDue, overBudget] = await Promise.all([
    settle(["holding"], [] as AccountRow[], () => listAccounts(sb)),
    settle(["holding", "neverReconciled"], [] as LedgerBalance[], () => getLedgerBalances(sb, null, today)),
    settle(["neverReconciled", "noLongerAgree"], [] as BankAccountWithGl[], () => listBankAccounts(sb)),
    settle(["neverReconciled"], new Map<string, string>(), () => lastReconciledByBankAccount(sb)),
    settle(["noLongerAgree"], [] as ReconciliationChange[], () => getReconciliationChanges(sb)),
    settle(["futureDated"], [] as TransactionListRow[], () => getTransactionList(sb, addDays(today, 1), "9999-12-31")),
    settle(["waiting"], 0, () => waitingLineCount(sb)),
    options.backups ? settle(["backup"], null as string | null, () => latestBackupDate(sb)) : Promise.resolve(null),
    settle(["recurringDue"], [] as RecurringDueRow[], () => recurringDueBefore(sb, today)),
    settle(["overBudget"], null as OverBudgetRow[] | null, () => overBudgetToday(sb, today)),
  ]);

  const accountById = new Map(accountRows.map((a) => [a.id, a]));
  const accounts: ExceptionAccount[] = balances.map((b: LedgerBalance) => ({
    accountId: b.accountId,
    accountCode: b.accountCode,
    name: b.name,
    accountType: b.accountType,
    isContra: accountById.get(b.accountId)?.is_contra ?? false,
    isClearing: accountById.get(b.accountId)?.is_clearing ?? false,
    detailType: accountById.get(b.accountId)?.detail_type ?? null,
    debitBase: b.debitBase,
    creditBase: b.creditBase,
  }));
  const bankAccounts: ExceptionBankAccount[] = banks.map((b) => ({
    bankAccountId: b.id,
    accountId: b.account_id,
    accountName: b.account_name || b.bank_name,
    lastReconciledDate: lastReconciled.get(b.id) ?? null,
  }));
  const balanceByAccountId = new Map(accounts.map((a) => [a.accountId, signedBalance(a)]));

  return {
    waitingLines,
    neverReconciled: unreconciledBankAccounts(bankAccounts, balanceByAccountId, today).filter(
      (row) => row.lastReconciledDate === null,
    ),
    noLongerAgree: unavailable.includes("noLongerAgree") ? [] : reconciliationsNoLongerAgreeing(bankAccounts, changes, today),
    // Without the chart, Uncategorized cannot be told from any other account.
    holding: unavailable.includes("holding") ? [] : holdingAccounts(accounts),
    futureDated: futureDatedEntries(future, today),
    recurringDue,
    overBudget,
    ...(options.backups
      ? {
          backup: unavailable.includes("backup")
            ? null
            : { lastBackup, expected: expectedBackupDate(options.now ?? new Date()) },
        }
      : {}),
    unavailable,
  };
}
