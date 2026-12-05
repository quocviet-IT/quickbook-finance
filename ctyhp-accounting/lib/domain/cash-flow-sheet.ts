/**
 * The Statement of Cash Flows as rows and as an export sheet. Moved here from
 * the Cash Flow screen in 3.0.48 so the month-end pack, which is drawn on the
 * server, prints the statement exactly as the screen and its own PDF do.
 */
import type { IndirectCashFlowReport } from "@/lib/domain/cashflow";
import { fromMinor } from "@/lib/domain/money";
import { sanitizeExportFileName, type ReportExportSheet } from "@/lib/domain/report-export";
import { formatDateRange } from "@/lib/format";

export type CashFlowReportRange = { from: string; to: string };

export type CashFlowDisplayRow = {
  key: string;
  kind: "line" | "total" | "meta" | "warning";
  section: string;
  label: string;
  amount: number;
  lineCode?: string;
  detailCount?: number;
};

const SECTION_LABELS = {
  operating: "Operating",
  investing: "Investing",
  financing: "Financing",
  unclassified: "Review",
} as const;

/** The statement's rows, top to bottom, as the screen lists them. */
export function cashFlowRows(report: IndirectCashFlowReport): CashFlowDisplayRow[] {
  const rows: CashFlowDisplayRow[] = [
    {
      key: "opening_cash",
      kind: "meta",
      section: "Cash",
      label: "Beginning cash",
      amount: report.openingMinor,
    },
  ];

  for (const section of ["operating", "investing", "financing"] as const) {
    for (const line of report.lines.filter((item) => item.section === section)) {
      rows.push({
        key: line.lineCode,
        kind: "line",
        section: SECTION_LABELS[section],
        label: line.label,
        amount: line.amountMinor,
        lineCode: line.lineCode,
        detailCount: line.detailCount,
      });
    }
    rows.push({
      key: `net_${section}`,
      kind: "total",
      section: SECTION_LABELS[section],
      label: `Net cash from ${section} activities`,
      amount: report[section],
    });
  }

  if (!report.classificationComplete) {
    const line = report.lines.find((item) => item.section === "unclassified");
    rows.push({
      key: "unclassified",
      kind: "warning",
      section: "Review",
      label: "Unclassified cash flow",
      amount: report.unclassifiedMinor,
      lineCode: "unclassified",
      detailCount: line?.detailCount ?? report.unclassifiedCount,
    });
  }

  rows.push(
    {
      key: "net_change",
      kind: "total",
      section: "Cash",
      label: "Net change in cash",
      amount: report.operating + report.investing + report.financing,
    },
    {
      key: "ending_statement",
      kind: "total",
      section: "Cash",
      label: "Ending cash per cash flow statement",
      amount: report.endingCashStatementMinor,
    },
    {
      key: "balance_sheet_cash",
      kind: "meta",
      section: "Cash",
      label: "Balance Sheet cash",
      amount: report.balanceSheetCashMinor,
    },
    {
      key: "difference",
      kind: report.differenceMinor === 0 ? "total" : "warning",
      section: "Control",
      label: "Reconciliation difference",
      amount: report.differenceMinor,
    },
  );
  return rows;
}

/** The statement as the screen shows it: section, line, how many journals back it, amount. */
export function cashFlowSheet(
  report: IndirectCashFlowReport,
  range: CashFlowReportRange,
  companyName: string,
  currencyCode: string,
  decimals: number,
): ReportExportSheet {
  return {
    fileName: sanitizeExportFileName(`cash-flow-${range.from}-to-${range.to}`),
    companyName,
    title: "Statement of Cash Flows",
    subtitle: formatDateRange(range.from, range.to),
    currencyCode,
    columns: [
      { key: "section", header: "Section", kind: "text" },
      { key: "label", header: "Cash flow line", kind: "text" },
      { key: "evidence", header: "Evidence (journals)", kind: "number" },
      { key: "amount", header: "Amount", kind: "money" },
    ],
    rows: cashFlowRows(report).map((row) => ({
      section: row.section,
      label: row.label,
      evidence: row.detailCount ?? null,
      amount: fromMinor(row.amount, decimals),
    })),
  };
}
