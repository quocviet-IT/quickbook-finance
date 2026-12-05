/**
 * The month-end pack (3.0.48): the reports a company sends out for a month,
 * read together and issued as one PDF with a cover, a contents page and the
 * period on every page.
 *
 * The point of reading them together is that they tie to each other. Run one
 * report a day later than the rest and the pack no longer agrees with itself,
 * which is why the cover states the ties it can check, with both figures.
 *
 * Pure: the catalog, the month, the default month, the ties and the file name.
 * The reading is in lib/services/month-end-pack.ts and the drawing in
 * lib/pdf/month-end-pack-pdf.ts.
 */
import { fiscalYearForDate } from "@/lib/domain/fiscal";
import { GENERAL_LEDGER_COLUMNS } from "@/lib/domain/ledger-report-sheets";
import { sanitizeExportFileName, type ReportExportSheet } from "@/lib/domain/report-export";
import type { RecordedCloseStep } from "@/lib/domain/close-record";
import { formatDate } from "@/lib/format";

export type PackReportKey =
  | "profit-and-loss"
  | "balance-sheet"
  | "cash-flow"
  | "trial-balance"
  | "ar-aging"
  | "ap-aging"
  | "reconciliations"
  | "close-checklist"
  | "exceptions"
  | "sales-tax"
  | "journal"
  | "general-ledger"
  | "voided-entries";

export interface PackReport {
  key: PackReportKey;
  title: string;
  /** What the report covers, as the screen says it. */
  covers: string;
  byDefault: boolean;
}

/** Every report a pack can hold, in the order a pack prints them. */
export const PACK_REPORTS: readonly PackReport[] = [
  { key: "profit-and-loss", title: "Profit and Loss", covers: "The month, and the year to date", byDefault: true },
  { key: "balance-sheet", title: "Balance Sheet", covers: "At the month's last day", byDefault: true },
  { key: "cash-flow", title: "Statement of Cash Flows", covers: "The month", byDefault: true },
  { key: "trial-balance", title: "Trial Balance", covers: "At the month's last day", byDefault: true },
  { key: "ar-aging", title: "Accounts Receivable Aging", covers: "At the month's last day", byDefault: true },
  { key: "ap-aging", title: "Accounts Payable Aging", covers: "At the month's last day", byDefault: true },
  { key: "reconciliations", title: "Reconciliation Report", covers: "Statements ending in the month", byDefault: true },
  { key: "close-checklist", title: "Close checklist", covers: "The month, as it stands when issued", byDefault: true },
  { key: "exceptions", title: "Exception Report", covers: "The month", byDefault: true },
  { key: "sales-tax", title: "Sales Tax Liability", covers: "The month", byDefault: false },
  { key: "journal", title: "Journal Report", covers: "The month", byDefault: false },
  { key: "general-ledger", title: "General Ledger", covers: "The month", byDefault: false },
  { key: "voided-entries", title: "Voided and Reversed Entries", covers: "The month", byDefault: false },
];

export const DEFAULT_PACK_REPORTS: readonly PackReportKey[] = PACK_REPORTS.filter((r) => r.byDefault).map((r) => r.key);

const KNOWN = new Set<string>(PACK_REPORTS.map((r) => r.key));

/** The reports asked for that a pack can hold, each once, in the order a pack prints them. */
export function packReportKeys(asked: readonly string[]): PackReportKey[] {
  const wanted = new Set(asked.filter((key) => KNOWN.has(key)));
  return PACK_REPORTS.map((r) => r.key).filter((key) => wanted.has(key));
}

export function packReportTitle(key: PackReportKey): string {
  return PACK_REPORTS.find((r) => r.key === key)?.title ?? key;
}

/* --------------------------------------------------------------- the month */

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export interface PackMonth {
  /** "2026-10" */
  key: string;
  from: string;
  to: string;
  /** The first day of the fiscal year the month is in, where the year-to-date column starts. */
  yearStart: string;
  /** "October 2026" */
  label: string;
}

/** The month "YYYY-MM" as a pack covers it. */
export function packMonth(key: string, fiscalStartMonth: number): PackMonth {
  const match = /^(\d{4})-(\d{2})$/.exec(key);
  const year = match ? Number(match[1]) : NaN;
  const month = match ? Number(match[2]) : NaN;
  if (!match || month < 1 || month > 12 || year < 2000 || year > 2100) throw new Error("Choose a month for the pack");
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const from = `${key}-01`;
  const fiscalYear = fiscalYearForDate(from, fiscalStartMonth);
  return {
    key,
    from,
    to: `${key}-${String(last).padStart(2, "0")}`,
    yearStart: `${fiscalYear}-${String(fiscalStartMonth).padStart(2, "0")}-01`,
    label: `${MONTH_NAMES[month - 1]} ${year}`,
  };
}

/**
 * The month a pack starts on: the oldest month that has ended and is still
 * open, which is the one being closed; without one, the month before today's.
 *
 * A month that ended before the books' first entry is skipped (3.0.49): a
 * company whose periods start in January and whose first entry is in June
 * would otherwise open on an empty January, every figure on the cover $0.00.
 * `firstEntryDate` is the earliest posted entry's date, null when there is
 * none — and then no open month has anything in it.
 */
export function defaultPackMonth(
  periods: readonly { periodStart: string; periodEnd: string; status: string }[],
  today: string,
  firstEntryDate: string | null,
): string {
  const open = periods
    .filter((p) => p.status === "open" && p.periodEnd < today && firstEntryDate !== null && p.periodEnd >= firstEntryDate)
    .sort((a, b) => a.periodEnd.localeCompare(b.periodEnd))[0];
  if (open) return open.periodStart.slice(0, 7);
  const [year, month] = today.split("-").map(Number);
  const previous = new Date(Date.UTC(year, month - 2, 1));
  return previous.toISOString().slice(0, 7);
}

/* --------------------------------------------------------------- the ties */

/**
 * The figures the ties compare, each pair present only when both reports are
 * in the pack. Debit-positive minor units, as the reports print them.
 */
export interface PackFigures {
  trialBalance?: { debitMinor: number; creditMinor: number };
  /** The Profit and Loss year to date, and the Balance Sheet's current-year earnings. */
  netIncome?: { profitAndLossMinor: number; balanceSheetMinor: number };
  /**
   * Receivables and payables ties are for an aging that is as of the month's
   * end. Today's aging is not (it shows what is still open today), so the pack
   * does not pass these; they stay for an as-of aging to come.
   */
  receivables?: { agingMinor: number; balanceSheetMinor: number };
  payables?: { agingMinor: number; balanceSheetMinor: number };
  /** The Statement of Cash Flows' ending cash, and the cash on the Balance Sheet. */
  cash?: { cashFlowMinor: number; balanceSheetMinor: number };
}

export interface PackCheck {
  key: "trial-balance" | "net-income" | "receivables" | "payables" | "cash";
  label: string;
  left: { label: string; minor: number };
  right: { label: string; minor: number };
  ties: boolean;
  /** Left less right, as a positive amount; zero when it ties. */
  differenceMinor: number;
}

function check(
  key: PackCheck["key"],
  label: string,
  left: PackCheck["left"],
  right: PackCheck["right"],
): PackCheck {
  const differenceMinor = Math.abs(left.minor - right.minor);
  return { key, label, left, right, ties: differenceMinor === 0, differenceMinor };
}

/**
 * The ties a pack can make with the reports in it. Each states both figures:
 * a tie that does not hold is printed with what it is out by, and does not
 * stop the pack, because the reader needs the pack to see why.
 */
export function packChecks(figures: PackFigures): PackCheck[] {
  const out: PackCheck[] = [];
  const { trialBalance, netIncome, receivables, payables, cash } = figures;
  if (trialBalance) {
    out.push(
      check("trial-balance", "Trial Balance debits equal credits", { label: "Debits", minor: trialBalance.debitMinor }, { label: "Credits", minor: trialBalance.creditMinor }),
    );
  }
  if (netIncome) {
    out.push(
      check(
        "net-income",
        "Net income for the year agrees with the Balance Sheet",
        { label: "Profit and Loss, year to date", minor: netIncome.profitAndLossMinor },
        { label: "Balance Sheet, current year earnings", minor: netIncome.balanceSheetMinor },
      ),
    );
  }
  if (receivables) {
    out.push(
      check(
        "receivables",
        "Receivables aging agrees with the Balance Sheet",
        { label: "AR Aging total", minor: receivables.agingMinor },
        { label: "Accounts Receivable", minor: receivables.balanceSheetMinor },
      ),
    );
  }
  if (payables) {
    out.push(
      check(
        "payables",
        "Payables aging agrees with the Balance Sheet",
        { label: "AP Aging total", minor: payables.agingMinor },
        { label: "Accounts Payable", minor: payables.balanceSheetMinor },
      ),
    );
  }
  if (cash) {
    out.push(
      check(
        "cash",
        "Cash at the month's end agrees with the Balance Sheet",
        { label: "Statement of Cash Flows, ending cash", minor: cash.cashFlowMinor },
        { label: "Cash accounts on the Balance Sheet", minor: cash.balanceSheetMinor },
      ),
    );
  }
  return out;
}

/** "Example-Co-Inc-month-end-pack-2026-10" */
export function packFileName(companyName: string, monthKey: string): string {
  return sanitizeExportFileName(`${companyName.replace(/\./g, "")}-month-end-pack-${monthKey}`);
}

/* ------------------------------------------- named packs and issued packs */

/** The longest name a pack can have; migration 0204 holds the same limit. */
export const PACK_NAME_MAX = 80;

/** How many issued packs the history shows at once, newest first. All are in Saved Reports. */
export const ISSUED_PACKS_SHOWN = 100;

/** A named set of reports (3.0.49), as the screen holds it. */
export interface NamedPack {
  id: string;
  name: string;
  reports: PackReportKey[];
}

/**
 * Why a name cannot be given to a pack, or null when it can. `others` are
 * the other live packs' names: two cannot share one, whatever its case.
 */
export function packNameProblem(name: string, others: readonly string[]): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Give the pack a name.";
  if (trimmed.length > PACK_NAME_MAX) return `A pack's name is ${PACK_NAME_MAX} characters or fewer.`;
  const lower = trimmed.toLowerCase();
  if (others.some((other) => other.trim().toLowerCase() === lower)) return `There is already a pack named "${trimmed}".`;
  return null;
}

/** Whether two choices hold the same reports, in whatever order they were ticked. */
export function sameReports(a: readonly string[], b: readonly string[]): boolean {
  const x = packReportKeys(a);
  const y = packReportKeys(b);
  return x.length === y.length && x.every((key, i) => key === y[i]);
}

/** The title an issued pack is kept under in Saved Reports. */
export function issueTitle(monthLabel: string, packName: string | null): string {
  return `${packName ?? "Month-end pack"} · ${monthLabel}`;
}

/** The ties as an issue keeps them: what the cover printed. */
export type IssuedCheck = Pick<PackCheck, "label" | "ties" | "differenceMinor">;

/** How an issued pack's ties read in a list: a tone and a few words. */
export function tiesSummary(checks: readonly IssuedCheck[]): { tone: "positive" | "warning" | "muted"; text: string } {
  if (checks.length === 0) return { tone: "muted", text: "None to check" };
  const out = checks.filter((c) => !c.ties).length;
  if (out === 0) return { tone: "positive", text: checks.length === 1 ? "Ties" : `All ${checks.length} tie` };
  return { tone: "warning", text: `${out} of ${checks.length} out` };
}

/* ------------------------------------------------- sheets only a pack prints */

const STEP_STATUS: Record<RecordedCloseStep["status"], string> = {
  complete: "Done",
  outstanding: "Outstanding",
  "not-applicable": "Does not apply",
  unavailable: "Could not check",
};

/** The month's close checklist as it stands when the pack is issued: each step, its state and what it found. */
export function closeChecklistSheet(
  steps: readonly RecordedCloseStep[],
  meta: { companyName: string; currencyCode: string; monthLabel: string; asOf: string },
): ReportExportSheet {
  return {
    fileName: sanitizeExportFileName(`close-checklist-${meta.monthLabel}`),
    companyName: meta.companyName,
    title: "Close checklist",
    subtitle: `${meta.monthLabel} · as it stood on ${formatDate(meta.asOf)}`,
    currencyCode: meta.currencyCode,
    columns: [
      { key: "step", header: "Step", width: 40 },
      { key: "status", header: "Status", width: 18 },
      { key: "evidence", header: "What it found", width: 60 },
    ],
    rows: steps.map((step) => ({
      step: step.title,
      status: step.blocksClose && step.status === "outstanding" ? "Outstanding, blocks the close" : STEP_STATUS[step.status],
      evidence: step.evidence,
    })),
  };
}

/**
 * The General Ledger of every account with activity in the month, as one
 * sheet: each account's own sheet under a row naming it, in account order.
 */
export function combinedLedgerSheet(
  ledgers: readonly { accountLabel: string; sheet: ReportExportSheet }[],
  meta: { companyName: string; currencyCode: string; subtitle: string; fileName: string },
): ReportExportSheet {
  // With no account moved there are no rows, but the page still reads as a General Ledger.
  const columns = ledgers[0]?.sheet.columns ?? GENERAL_LEDGER_COLUMNS.map((column) => ({ ...column }));
  const blank = Object.fromEntries(columns.map((column) => [column.key, null])) as Record<string, string | number | null>;
  const labelKey = columns.find((column) => column.key === "memo")?.key ?? columns[0].key;
  const rows: Record<string, string | number | null>[] = [];
  const strongRows: number[] = [];
  for (const ledger of ledgers) {
    strongRows.push(rows.length);
    rows.push({ ...blank, [labelKey]: ledger.accountLabel }, ...ledger.sheet.rows);
  }
  return {
    fileName: meta.fileName,
    companyName: meta.companyName,
    title: "General Ledger",
    subtitle: meta.subtitle,
    currencyCode: meta.currencyCode,
    columns,
    rows,
    strongRows,
  };
}

/** What an aging in a pack shows, said under it: an aging is today's balances of the month's documents, not the month-end's. */
export function agingNote(asOf: string, documents: "invoices" | "bills"): { heading: string; text: string } {
  const one = documents === "invoices" ? "An invoice" : "A bill";
  const balance = documents === "invoices" ? "receivables" : "payables";
  return {
    heading: "What this aging shows",
    text: `The ${documents} and credits dated on or before ${formatDate(asOf)}, at what is still open on them today. ${one} paid after that date is left out, so this total is not the month-end ${balance} on the Balance Sheet.`,
  };
}

/**
 * Said under the Exception Report when some of its rows are dated outside the
 * month: several checks look over all of the books, so a pack for October can
 * rightly list a check number reused two years earlier. Null when every dated
 * row falls in the month.
 */
export function exceptionsOutsideMonthNote(
  rows: readonly Record<string, unknown>[],
  month: { from: string; to: string; label: string },
): { heading: string; text: string } | null {
  // Only a full date counts: the column also holds a year ("2025") or "never".
  const outside = rows.filter((row) => {
    const date = typeof row.date === "string" ? row.date : "";
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && (date < month.from || date > month.to);
  }).length;
  if (outside === 0) return null;
  return {
    heading: "Rows from other months",
    text: `${outside === 1 ? "One row here is" : `${outside} rows here are`} dated outside ${month.label}. Some checks look over all of the books rather than the month alone: a check number used twice, for one, pairs payments of any date.`,
  };
}

/** The reconciliations whose statement ends in the month, recounted. */
export function reconciliationsInMonth<T extends { statementEndingDate: string; stillAgrees: boolean }>(
  report: { lines: readonly T[]; outOfAgreement: number },
  from: string,
  to: string,
): { lines: T[]; outOfAgreement: number } {
  const lines = report.lines.filter((line) => line.statementEndingDate >= from && line.statementEndingDate <= to);
  return { lines, outOfAgreement: lines.filter((line) => !line.stillAgrees).length };
}
