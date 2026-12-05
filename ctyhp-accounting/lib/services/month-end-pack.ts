/**
 * Reading a month-end pack (3.0.48): every chosen report for one month, in one
 * request, each turned into the same export sheet its own screen prints, and
 * the ties the reports allow worked out from the same reads.
 *
 * Every call here is a read. A report that cannot be read is listed in the
 * pack with the reason, and the rest is issued: a pack missing one report is
 * worth more than none, and it says what is missing.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { agingExportSheet } from "@/lib/domain/aging-export";
import { cashFlowSheet } from "@/lib/domain/cash-flow-sheet";
import { checklistRecord } from "@/lib/domain/close-record";
import { exceptionReportSheet } from "@/lib/domain/exceptions";
import { dayBefore } from "@/lib/domain/fiscal";
import { generalLedgerSheet, journalReportSheet } from "@/lib/domain/ledger-report-sheets";
import {
  agingNote,
  closeChecklistSheet,
  combinedLedgerSheet,
  exceptionsOutsideMonthNote,
  packChecks,
  packFileName,
  packMonth,
  packReportTitle,
  reconciliationsInMonth,
  type PackCheck,
  type PackFigures,
  type PackMonth,
  type PackReportKey,
} from "@/lib/domain/month-end-pack";
import { reconciliationListSheet } from "@/lib/domain/reconciliation-list";
import type { ReportExportSheet } from "@/lib/domain/report-export";
import {
  buildBalanceSheet,
  buildProfitAndLoss,
  buildTrialBalance,
  netIncomeOf,
  type LedgerBalance,
} from "@/lib/domain/reports";
import { buildSalesTaxLiability, salesTaxLiabilitySheet } from "@/lib/domain/sales-tax-liability";
import {
  balanceSheetStatement,
  indexAccounts,
  pnlStatement,
  statementSheet,
  trialBalanceStatement,
} from "@/lib/domain/statement";
import type { StatementColumnSpec } from "@/lib/domain/statement-columns";
import { voidedEntriesSheet } from "@/lib/domain/voided-entries";
import { formatDate, formatDateRange, formatMoney } from "@/lib/format";
import { buildPackPdf, type PackPdf, type PackSection } from "@/lib/pdf/month-end-pack-pdf";
import { hasPermission } from "@/lib/services/access";
import { getAccountingContext, type AccountingPeriodRow } from "@/lib/services/accounting-dashboard/context";
import { getCloseReadiness } from "@/lib/services/accounting-dashboard/close-readiness";
import { listAccounts } from "@/lib/services/accounts";
import { getApAging, getArAging } from "@/lib/services/aging";
import { getCashFlow } from "@/lib/services/cashflow";
import { getExceptionReport } from "@/lib/services/exceptions";
import { getGeneralLedger, listJournalEntries, type JournalEntrySummary } from "@/lib/services/journal";
import { reportPageContext } from "@/lib/services/report-context";
import { getLedgerBalances } from "@/lib/services/reports";
import { getReconciliationList, getVoidedEntries } from "@/lib/services/review-reports";
import { getSalesTaxLiabilityData } from "@/lib/services/sales-tax-liability";

export class MonthEndPackError extends Error {}

export interface MonthEndPack {
  pdf: PackPdf;
  /** The month the pack covers. */
  month: PackMonth;
  fileName: string;
  checks: PackCheck[];
  /** Each report and whether it could be read. */
  sections: { key: PackReportKey; title: string; read: boolean }[];
}

const JOURNAL_PAGE = 1000;

/** The cash-flow roles acc_cash_flow_indirect counts as cash (migration 0081). */
const CASH_ROLES: ReadonlySet<string> = new Set(["cash", "cash_equivalent", "restricted_cash"]);

function errorText(cause: unknown): string {
  return cause instanceof Error && cause.message ? cause.message : "it could not be read";
}

/**
 * The month's pack: the reports in `reports` (already the catalog's keys, in
 * its order) for the month `monthKey`, read now, drawn as one PDF.
 */
export async function buildMonthEndPack(
  sb: SupabaseClient,
  input: { monthKey: string; reports: readonly PackReportKey[]; issuedBy: string; issuedAt: string },
): Promise<MonthEndPack> {
  if (input.reports.length === 0) throw new MonthEndPackError("Choose at least one report for the pack");
  const ctx = await reportPageContext(sb);
  const month = packMonth(input.monthKey, ctx.presets.fiscalStartMonth);
  const { from, to, yearStart } = month;
  const money = (minor: number) => formatMoney(minor, ctx.currencyCode, ctx.decimals);
  const wants = (key: PackReportKey) => input.reports.includes(key);

  // One read of each set of balances, shared by every report that needs it.
  const ledger = new Map<string, Promise<LedgerBalance[]>>();
  const balances = (rangeFrom: string | null, rangeTo: string) => {
    const key = `${rangeFrom ?? ""}:${rangeTo}`;
    let read = ledger.get(key);
    if (!read) {
      read = getLedgerBalances(sb, rangeFrom, rangeTo);
      ledger.set(key, read);
    }
    return read;
  };
  let accountsRead: Promise<Awaited<ReturnType<typeof listAccounts>>> | null = null;
  const accounts = () => (accountsRead ??= listAccounts(sb));
  const accountIndex = async () =>
    indexAccounts(
      (await accounts()).map((a) => ({ id: a.id, code: a.account_code, name: a.name, type: a.account_type, parentId: a.parent_account_id })),
    );
  const pointColumn: StatementColumnSpec = { key: "end", label: `As of ${formatDate(to)}`, sub: "", from: null, to, isTotal: false };
  const sheetBase = { companyName: ctx.companyName, currencyCode: ctx.currencyCode };

  const figures: PackFigures = {};

  const builders: Record<PackReportKey, () => Promise<ReportExportSheet>> = {
    "profit-and-loss": async () => {
      const [monthRows, yearRows, index] = await Promise.all([balances(from, to), balances(yearStart, to), accountIndex()]);
      const pnls = [buildProfitAndLoss(monthRows), buildProfitAndLoss(yearRows)];
      const columns: StatementColumnSpec[] = [
        { key: "month", label: month.label, sub: "", from, to, isTotal: false },
        { key: "ytd", label: "Year to date", sub: formatDateRange(yearStart, to), from: yearStart, to, isTotal: false },
      ];
      return statementSheet(pnlStatement({ columns, pnls, accounts: index, showPercent: false, change: false }), {
        ...sheetBase,
        decimals: ctx.decimals,
        subtitle: `${formatDateRange(from, to)}, and the year to date`,
        fileName: `profit-and-loss-${month.key}`,
      });
    },
    "balance-sheet": async () => {
      const [rows, earlier, index] = await Promise.all([balances(null, to), balances(null, dayBefore(yearStart)), accountIndex()]);
      return statementSheet(
        balanceSheetStatement({
          columns: [pointColumn],
          sheets: [buildBalanceSheet(rows)],
          priorEarnings: [netIncomeOf(earlier)],
          fiscalYearStarts: [yearStart],
          accounts: index,
          change: false,
        }),
        { ...sheetBase, decimals: ctx.decimals, subtitle: `As of ${formatDate(to)}`, fileName: `balance-sheet-${to}` },
      );
    },
    "cash-flow": async () => cashFlowSheet(await getCashFlow(sb, from, to), { from, to }, ctx.companyName, ctx.currencyCode, ctx.decimals),
    "trial-balance": async () => {
      const [rows, index] = await Promise.all([balances(null, to), accountIndex()]);
      return statementSheet(trialBalanceStatement({ columns: [pointColumn], tbs: [buildTrialBalance(rows)], accounts: index }), {
        ...sheetBase,
        decimals: ctx.decimals,
        subtitle: `As of ${formatDate(to)}`,
        fileName: `trial-balance-${to}`,
      });
    },
    "ar-aging": async () => {
      const report = await getArAging(sb, to);
      const sheet = agingExportSheet({ grouping: "grid", rows: report.rows, partyLabel: "Customer", ...sheetBase, asOf: to, baseDecimals: ctx.decimals });
      return { ...sheet, notes: [...(sheet.notes ?? []), agingNote(to, "invoices")] };
    },
    "ap-aging": async () => {
      const report = await getApAging(sb, to);
      const sheet = agingExportSheet({ grouping: "grid", rows: report.rows, partyLabel: "Vendor", ...sheetBase, asOf: to, baseDecimals: ctx.decimals });
      return { ...sheet, notes: [...(sheet.notes ?? []), agingNote(to, "bills")] };
    },
    reconciliations: async () => {
      const report = reconciliationsInMonth(await getReconciliationList(sb), from, to);
      const sheet = reconciliationListSheet(report, { ...sheetBase, today: ctx.today, baseDecimals: ctx.decimals, timeZone: ctx.timeZone });
      return { ...sheet, subtitle: `Statements ending ${formatDateRange(from, to)}` };
    },
    "close-checklist": async () => {
      const period = await periodOf(sb, from);
      if (!period) throw new MonthEndPackError(`no accounting period covers ${month.label}; set the year's periods up in Accounting periods`);
      const readiness = await getCloseReadiness(sb, await getAccountingContext(sb), period);
      if (!readiness) throw new MonthEndPackError("the close checklist could not be worked out");
      return closeChecklistSheet(checklistRecord(readiness.steps), { ...sheetBase, monthLabel: month.label, asOf: ctx.today });
    },
    exceptions: async () => {
      const sheet = exceptionReportSheet(await getExceptionReport(sb, from, to, ctx.today), { ...sheetBase, decimals: ctx.decimals, from, to });
      const outside = exceptionsOutsideMonthNote(sheet.rows, month);
      return outside ? { ...sheet, notes: [...(sheet.notes ?? []), outside] } : sheet;
    },
    "sales-tax": async () =>
      salesTaxLiabilitySheet(buildSalesTaxLiability(await getSalesTaxLiabilityData(sb, from, to), "monthly"), { ...sheetBase, money }),
    journal: async () => {
      const entries: JournalEntrySummary[] = [];
      for (let offset = 0; ; offset += JOURNAL_PAGE) {
        const page = await listJournalEntries(sb, { from, to }, { offset, limit: JOURNAL_PAGE });
        entries.push(...page);
        if (page.length < JOURNAL_PAGE) break;
      }
      // The screen lists the newest first; a printed month reads from its first day.
      entries.sort(
        (a, b) => a.entryDate.localeCompare(b.entryDate) || a.entryNumber.localeCompare(b.entryNumber, "en-US", { numeric: true }),
      );
      return journalReportSheet(entries, { from, to }, { ...sheetBase, baseDecimals: ctx.decimals });
    },
    "general-ledger": async () => {
      const [moved, index] = await Promise.all([balances(from, to), accountIndex()]);
      const active = moved
        .filter((row) => row.debitBase !== 0 || row.creditBase !== 0)
        .sort((a, b) => a.accountCode.localeCompare(b.accountCode, "en-US", { numeric: true }));
      const ledgers: { accountLabel: string; sheet: ReportExportSheet }[] = [];
      // One account at a time: each reads its own lines, and a month has few accounts with activity.
      for (const row of active) {
        const ledgerRead = await getGeneralLedger(sb, row.accountId, from, to);
        ledgers.push({
          accountLabel: `${row.accountCode} ${index.get(row.accountId)?.name ?? row.name}`,
          sheet: generalLedgerSheet(ledgerRead, ledgerRead.rows, { from, to }, { ...sheetBase, baseDecimals: ctx.decimals }),
        });
      }
      return combinedLedgerSheet(ledgers, {
        ...sheetBase,
        subtitle: `Every account with activity · ${formatDateRange(from, to)}`,
        fileName: `general-ledger-${month.key}`,
      });
    },
    "voided-entries": async () => {
      const report = await getVoidedEntries(sb, { from, to }, ctx.timeZone, await hasPermission(sb, "audit.read"));
      return voidedEntriesSheet(report, { ...sheetBase, from, to, baseDecimals: ctx.decimals, timeZone: ctx.timeZone });
    },
  };

  // Every report at once; each one's failure is its own.
  const settled = await Promise.allSettled(input.reports.map((key) => builders[key]()));
  const sections: PackSection[] = input.reports.map((key, i) => {
    const result = settled[i];
    return result.status === "fulfilled"
      ? { title: packReportTitle(key), sheet: result.value }
      : { title: packReportTitle(key), sheet: null, unavailable: errorText(result.reason) };
  });

  // The ties, from the same reads the reports printed.
  const read = (key: PackReportKey) => wants(key) && settled[input.reports.indexOf(key)].status === "fulfilled";
  if (read("trial-balance")) {
    const tb = buildTrialBalance(await balances(null, to));
    figures.trialBalance = { debitMinor: tb.totalDebit, creditMinor: tb.totalCredit };
  }
  if (read("profit-and-loss") && read("balance-sheet")) {
    const [yearRows, toRows, earlier] = await Promise.all([balances(yearStart, to), balances(null, to), balances(null, dayBefore(yearStart))]);
    figures.netIncome = {
      profitAndLossMinor: buildProfitAndLoss(yearRows).netIncome,
      balanceSheetMinor: netIncomeOf(toRows) - netIncomeOf(earlier),
    };
  }
  if (read("cash-flow") && read("balance-sheet")) {
    const [flow, toRows, chart] = await Promise.all([getCashFlow(sb, from, to), balances(null, to), accounts()]);
    // Cash as the Statement of Cash Flows counts it (acc_cash_flow_indirect): the accounts whose cash-flow role is cash.
    const cashAccounts = new Set(chart.filter((a) => CASH_ROLES.has(a.cash_flow_role)).map((a) => a.id));
    figures.cash = {
      cashFlowMinor: flow.endingCashStatementMinor,
      balanceSheetMinor: toRows.filter((row) => cashAccounts.has(row.accountId)).reduce((sum, row) => sum + row.debitBase - row.creditBase, 0),
    };
  }
  const checks = packChecks(figures);

  const pdf = buildPackPdf({
    companyName: ctx.companyName,
    monthLabel: month.label,
    basis: "Accrual basis",
    currencyCode: ctx.currencyCode,
    issuedAt: input.issuedAt,
    issuedBy: input.issuedBy,
    timeZone: ctx.timeZone,
    checks,
    money,
    sections,
  });
  return {
    pdf,
    month,
    fileName: packFileName(ctx.companyName, month.key),
    checks,
    sections: input.reports.map((key, i) => ({ key, title: packReportTitle(key), read: settled[i].status === "fulfilled" })),
  };
}

/** The accounting period that starts on the month's first day, whatever its fiscal year. */
async function periodOf(sb: SupabaseClient, from: string): Promise<AccountingPeriodRow | null> {
  const { data, error } = await sb
    .from("acc_accounting_period")
    .select("id,label,period_start,period_end,status")
    .eq("period_start", from)
    .maybeSingle();
  if (error) throw new MonthEndPackError(error.message);
  if (!data) return null;
  const row = data as { id: string; label: string; period_start: string; period_end: string; status: string };
  return { id: row.id, label: row.label, periodStart: row.period_start, periodEnd: row.period_end, status: row.status };
}
