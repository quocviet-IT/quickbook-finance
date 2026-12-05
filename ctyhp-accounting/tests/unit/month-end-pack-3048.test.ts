import { describe, expect, it } from "vitest";
import {
  DEFAULT_PACK_REPORTS,
  PACK_REPORTS,
  agingNote,
  combinedLedgerSheet,
  defaultPackMonth,
  exceptionsOutsideMonthNote,
  packChecks,
  packFileName,
  packMonth,
  packReportKeys,
} from "@/lib/domain/month-end-pack";

/**
 * 3.0.48: the month-end pack. One month, chosen reports, one PDF; every report
 * read in one request so the pack ties to itself, and the ties printed on the
 * cover. These are the pure parts.
 */
describe("the reports a pack can hold", () => {
  it("offers thirteen, nine of them chosen by default in the order they print", () => {
    expect(PACK_REPORTS).toHaveLength(13);
    expect(DEFAULT_PACK_REPORTS).toEqual([
      "profit-and-loss",
      "balance-sheet",
      "cash-flow",
      "trial-balance",
      "ar-aging",
      "ap-aging",
      "reconciliations",
      "close-checklist",
      "exceptions",
    ]);
    expect(PACK_REPORTS.filter((r) => !r.byDefault).map((r) => r.key)).toEqual([
      "sales-tax",
      "journal",
      "general-ledger",
      "voided-entries",
    ]);
  });

  it("keeps only known reports, each once, in the catalog's order whatever order they were asked in", () => {
    expect(packReportKeys(["exceptions", "balance-sheet", "nonsense", "balance-sheet"])).toEqual(["balance-sheet", "exceptions"]);
    expect(packReportKeys([])).toEqual([]);
  });
});

describe("the month a pack covers", () => {
  it("runs from the month's first day to its last, with the year to date from the fiscal year's start", () => {
    expect(packMonth("2026-10", 1)).toEqual({ key: "2026-10", from: "2026-10-01", to: "2026-10-31", yearStart: "2026-01-01", label: "October 2026" });
    expect(packMonth("2026-02", 1).to).toBe("2026-02-28");
    // A fiscal year from July: October 2026 is in the year that began July 2026; March 2027 too.
    expect(packMonth("2026-10", 7).yearStart).toBe("2026-07-01");
    expect(packMonth("2027-03", 7).yearStart).toBe("2026-07-01");
  });

  it("refuses something that is not a month", () => {
    expect(() => packMonth("2026-13", 1)).toThrow("Choose a month");
    expect(() => packMonth("October", 1)).toThrow("Choose a month");
  });

  it("starts at the oldest month that has ended and is still open, else the month before today's", () => {
    const periods = [
      { periodStart: "2026-09-01", periodEnd: "2026-09-30", status: "closed" },
      { periodStart: "2026-10-01", periodEnd: "2026-10-31", status: "open" },
      { periodStart: "2026-11-01", periodEnd: "2026-11-30", status: "open" },
      { periodStart: "2026-12-01", periodEnd: "2026-12-31", status: "open" },
    ];
    expect(defaultPackMonth(periods, "2026-12-05", "2024-03-14")).toBe("2026-10");
    expect(defaultPackMonth([], "2026-12-05", "2024-03-14")).toBe("2026-11");
    expect(defaultPackMonth([], "2027-01-03", "2024-03-14")).toBe("2026-12");
  });

  it("skips a month that ended before the books' first entry (3.0.49)", () => {
    // Periods set up from January; the first entry was made in March.
    const periods = ["01", "02", "03", "04"].map((m) => ({
      periodStart: `2025-${m}-01`,
      periodEnd: `2025-${m}-${m === "02" ? "28" : m === "04" ? "30" : "31"}`,
      status: "open",
    }));
    expect(defaultPackMonth(periods, "2025-05-10", "2025-03-14")).toBe("2025-03");
    // An entry on a month's last day still makes that month the one.
    expect(defaultPackMonth(periods, "2025-05-10", "2025-01-31")).toBe("2025-01");
    // Nothing posted at all: no open month has anything in it, so the month before today's.
    expect(defaultPackMonth(periods, "2025-05-10", null)).toBe("2025-04");
  });
});

describe("the ties printed on the cover", () => {
  it("states each tie it can make, with both figures and the difference", () => {
    const checks = packChecks({
      trialBalance: { debitMinor: 1_250_000, creditMinor: 1_250_000 },
      netIncome: { profitAndLossMinor: 480_000, balanceSheetMinor: 480_000 },
      receivables: { agingMinor: 310_000, balanceSheetMinor: 335_000 },
    });
    expect(checks).toEqual([
      {
        key: "trial-balance",
        label: "Trial Balance debits equal credits",
        left: { label: "Debits", minor: 1_250_000 },
        right: { label: "Credits", minor: 1_250_000 },
        ties: true,
        differenceMinor: 0,
      },
      {
        key: "net-income",
        label: "Net income for the year agrees with the Balance Sheet",
        left: { label: "Profit and Loss, year to date", minor: 480_000 },
        right: { label: "Balance Sheet, current year earnings", minor: 480_000 },
        ties: true,
        differenceMinor: 0,
      },
      {
        key: "receivables",
        label: "Receivables aging agrees with the Balance Sheet",
        left: { label: "AR Aging total", minor: 310_000 },
        right: { label: "Accounts Receivable", minor: 335_000 },
        ties: false,
        differenceMinor: 25_000,
      },
    ]);
  });

  it("makes no tie whose two reports are not both in the pack", () => {
    expect(packChecks({})).toEqual([]);
  });
});

describe("packFileName", () => {
  it("names the file by company and month, safely", () => {
    expect(packFileName("Example Co., Inc.", "2026-10")).toBe("Example-Co-Inc-month-end-pack-2026-10");
  });
});

describe("what the pack says under a report", () => {
  const october = { from: "2026-10-01", to: "2026-10-31", label: "October 2026" };

  it("counts the exception rows dated outside the month, and only full dates", () => {
    const note = exceptionsOutsideMonthNote(
      [
        { check: "A check number used twice on one account", date: "2024-01-16" },
        { check: "A check number used twice on one account", date: "2026-10-09" },
        { check: "Entries dated in the future", date: "2026-11-03" },
        // A year, "never" and a blank are not dates and are never counted.
        { check: "A year with income and no costs", date: "2025" },
        { check: "Bank accounts not agreed to a statement", date: "never" },
        { check: "Entries recorded more than once", date: "" },
      ],
      october,
    );
    expect(note?.heading).toBe("Rows from other months");
    expect(note?.text).toMatch(/^2 rows here are dated outside October 2026\./);
  });

  it("says nothing when every dated row falls in the month", () => {
    expect(exceptionsOutsideMonthNote([{ date: "2026-10-01" }, { date: "2026-10-31" }, { date: "" }], october)).toBeNull();
    expect(exceptionsOutsideMonthNote([{ date: "2026-09-30" }], october)?.text).toMatch(/^One row here is dated outside/);
  });

  it("says an aging is today's balances of the month's documents, not the month-end's", () => {
    expect(agingNote("2026-10-31", "invoices").text).toBe(
      "The invoices and credits dated on or before 10/31/2026, at what is still open on them today. An invoice paid after that date is left out, so this total is not the month-end receivables on the Balance Sheet.",
    );
    expect(agingNote("2026-10-31", "bills").text).toContain("A bill paid after that date is left out, so this total is not the month-end payables");
  });

  it("keeps a General Ledger's columns when no account moved in the month", () => {
    const sheet = combinedLedgerSheet([], { companyName: "Example Co", currencyCode: "USD", subtitle: "Every account with activity", fileName: "gl" });
    expect(sheet.columns.map((c) => c.header)).toEqual(["Date", "Entry", "Source", "Memo", "Debit", "Credit", "Running"]);
    expect(sheet.rows).toEqual([]);
  });

  it("heads each account's lines with a bold row naming it", () => {
    const columns = [
      { key: "memo", header: "Memo" },
      { key: "running", header: "Running", kind: "money" as const },
    ];
    const ledger = (n: number) => ({
      fileName: "gl",
      companyName: "Example Co",
      title: "General Ledger",
      subtitle: "",
      currencyCode: "USD",
      columns,
      rows: Array.from({ length: n }, (_, i) => ({ memo: `Line ${i + 1}`, running: i })),
    });
    const sheet = combinedLedgerSheet(
      [
        { accountLabel: "1010 Checking", sheet: ledger(3) },
        { accountLabel: "1020 Savings", sheet: ledger(2) },
      ],
      { companyName: "Example Co", currencyCode: "USD", subtitle: "", fileName: "gl" },
    );
    expect(sheet.strongRows).toEqual([0, 4]);
    expect(sheet.rows[0]).toEqual({ memo: "1010 Checking", running: null });
    expect(sheet.rows[4]).toEqual({ memo: "1020 Savings", running: null });
    expect(sheet.rows).toHaveLength(7);
  });
});
