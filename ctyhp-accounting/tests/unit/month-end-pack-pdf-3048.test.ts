import { describe, expect, it } from "vitest";
import { jsPDF } from "jspdf";
import { buildPackPdf, columnWidths } from "@/lib/pdf/month-end-pack-pdf";
import type { ReportExportSheet } from "@/lib/domain/report-export";

/**
 * The pack PDF, drawn in Node as the route draws it. jsPDF writes text into
 * the page streams uncompressed by default, so what each page says can be
 * read back from the bytes.
 */
function sheet(title: string, rows: number): ReportExportSheet {
  return {
    fileName: title,
    companyName: "Example Co",
    title,
    subtitle: "10/01/2026 – 10/31/2026",
    currencyCode: "USD",
    columns: [
      { key: "account", header: "Account" },
      { key: "amount", header: "Amount", kind: "money" },
    ],
    rows: Array.from({ length: rows }, (_, i) => ({ account: `Account ${i + 1}`, amount: 100 + i })),
  };
}

const money = (minor: number) => `$${(minor / 100).toFixed(2)}`;

function text(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("latin1");
}

describe("buildPackPdf (3.0.48)", () => {
  const input = {
    companyName: "Example Co",
    monthLabel: "October 2026",
    basis: "Accrual basis",
    currencyCode: "USD",
    issuedAt: "2026-11-05T17:30:00Z",
    issuedBy: "dana@example.test",
    timeZone: "America/Los_Angeles",
    money,
    checks: [
      { key: "trial-balance" as const, label: "Trial Balance debits equal credits", left: { label: "Debits", minor: 500_000 }, right: { label: "Credits", minor: 500_000 }, ties: true, differenceMinor: 0 },
      { key: "receivables" as const, label: "Receivables aging agrees with the Balance Sheet", left: { label: "AR Aging total", minor: 310_000 }, right: { label: "Accounts Receivable", minor: 335_000 }, ties: false, differenceMinor: 25_000 },
    ],
    sections: [
      { title: "Profit and Loss", sheet: sheet("Profit and Loss", 12) },
      // Long enough to run onto a second page.
      { title: "General Ledger", sheet: sheet("General Ledger", 90) },
      { title: "Exception Report", sheet: null, unavailable: "the report timed out" },
    ],
  };

  it("puts the cover first, the contents second, and each report from its own page", () => {
    const pdf = buildPackPdf(input);
    expect(pdf.contents.map((c) => c.title)).toEqual(["Profit and Loss", "General Ledger", "Exception Report"]);
    expect(pdf.contents[0].page).toBe(3);
    // The ledger runs two pages, so the next report starts after them.
    expect(pdf.contents[2].page).toBeGreaterThan(pdf.contents[1].page + 1);
    expect(pdf.pageCount).toBe(pdf.contents[2].page);
  });

  it("prints the ties on the cover with both figures, and what a tie is out by", () => {
    const body = text(buildPackPdf(input).bytes);
    expect(body).toContain("Month-end pack");
    expect(body).toContain("How the reports tie");
    expect(body).toContain("Ties");
    expect(body).toContain("Out by $250.00");
    expect(body).toContain("AR Aging total $3100.00; Accounts Receivable $3350.00.");
  });

  it("repeats the company, report, month and basis on every report page, and numbers every page of the total", () => {
    const pdf = buildPackPdf(input);
    const body = text(pdf.bytes);
    const heads = body.match(/Example Co · General Ledger · October 2026 · Accrual basis/g) ?? [];
    expect(heads.length).toBe(pdf.contents[2].page - pdf.contents[1].page);
    expect(body).toContain(`Page 1 of ${pdf.pageCount}`);
    expect(body).toContain(`Page ${pdf.pageCount} of ${pdf.pageCount}`);
  });

  it("says a report could not be read, and still issues the rest", () => {
    const body = text(buildPackPdf(input).bytes);
    expect(body).toContain("This report could not be read for the pack: the report timed out.");
  });

  it("says a report with nothing in the month has nothing to list, under its column headings", () => {
    const pdf = buildPackPdf({ ...input, sections: [{ title: "Journal Report", sheet: sheet("Journal Report", 0) }] });
    const body = text(pdf.bytes);
    expect(body).toContain("Nothing to list for October 2026.");
    expect(body).toContain("Amount");
    expect(pdf.pageCount).toBe(3);
  });

  it("says when no tie can be checked", () => {
    const body = text(buildPackPdf({ ...input, checks: [] }).bytes);
    expect(body).toContain("No tie can be checked with the reports in this pack.");
  });
});

describe("columnWidths: how wide each column of a pack's table is drawn", () => {
  // The Journal Report's columns: nine, with dates, entry numbers and long descriptions.
  const columns = [
    { key: "number", header: "Number", kind: "text" as const, width: 14 },
    { key: "date", header: "Date", kind: "text" as const, width: 12 },
    { key: "source", header: "Source", kind: "text" as const, width: 18 },
    { key: "description", header: "Description", kind: "text" as const, width: 40 },
    { key: "amount", header: "Entry amount", kind: "money" as const, width: 16 },
    { key: "status", header: "Status", kind: "text" as const, width: 12 },
    { key: "account", header: "Account", kind: "text" as const, width: 34 },
    { key: "debit", header: "Debit", kind: "money" as const, width: 16 },
    { key: "credit", header: "Credit", kind: "money" as const, width: 16 },
  ];
  const cells = [
    ["JE-000412", "09/02/2025", "Journal", "Payroll — DEPOSIT FOR THE PERIOD ENDING AUGUST FROM THE PAYROLL SERVICE", "$1,234,567.00", "Posted", "1010 Operating Checking Account", "$1,234,567.00", ""],
  ];

  it("keeps every date, entry number and figure whole, and fits the page", () => {
    const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "letter" });
    const widths = columnWidths(doc, columns, cells, 7);
    expect(widths).not.toBeNull();
    doc.setFontSize(7);
    const room = (i: number, text: string) => widths![i] >= doc.getTextWidth(text) + 7;
    expect(room(0, "JE-000412")).toBe(true);
    expect(room(1, "09/02/2025")).toBe(true);
    expect(room(4, "$1,234,567.00")).toBe(true);
    expect(room(7, "$1,234,567.00")).toBe(true);
    const total = widths!.reduce((sum, w) => sum + w, 0);
    expect(total).toBeLessThanOrEqual(doc.internal.pageSize.getWidth() - 80 + 0.001);
    // The description keeps the most room, as the sheet proportions ask.
    expect(Math.max(...widths!)).toBe(widths![3]);
  });

  it("leaves the table to size itself when a column carries no width", () => {
    const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "letter" });
    expect(columnWidths(doc, [{ key: "a", header: "A" }], [["x"]], 8)).toBeNull();
  });
});
