/**
 * The month-end pack as one PDF (3.0.48): a cover with the ties, a contents
 * page, then each report under a running head that repeats the company, the
 * report, the month and the basis, and a footer with "Page X of Y".
 *
 * Drawn on the server with jsPDF and jspdf-autotable, the same libraries the
 * browser uses for a single report's PDF (lib/client/report-export.ts); the
 * cells are formatted by the same `formatExportCell`, so a figure reads the
 * same in the pack as in that report's own PDF.
 *
 * Order of work: the cover, then every report, then the contents page is
 * inserted as page 2 (only then are the reports' page numbers known), then a
 * last pass draws every running head and footer (only then is Y known).
 */
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatExportCell, type ReportExportColumn, type ReportExportSheet } from "@/lib/domain/report-export";
import type { PackCheck } from "@/lib/domain/month-end-pack";
import { formatDate, formatDateTime } from "@/lib/format";

export interface PackSection {
  title: string;
  /** Null when the report could not be read; `unavailable` says why, and the pack still issues. */
  sheet: ReportExportSheet | null;
  unavailable?: string;
}

export interface PackPdfInput {
  companyName: string;
  monthLabel: string;
  /** "Accrual basis" */
  basis: string;
  currencyCode: string;
  issuedAt: string;
  issuedBy: string;
  timeZone: string;
  checks: readonly PackCheck[];
  /** Formats a minor amount for the cover, in the base currency. */
  money: (minor: number) => string;
  sections: readonly PackSection[];
}

export interface PackPdf {
  bytes: Uint8Array;
  pageCount: number;
  /** Each report and the page it starts on, as the contents page prints them. */
  contents: { title: string; page: number }[];
}

const INK: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [71, 85, 105];
const ACCENT: [number, number, number] = [15, 118, 110];
const DANGER: [number, number, number] = [185, 28, 28];
const LEFT = 40;
const TOP = 40;
const CELL_PADDING = 3.5;

function pageWidth(doc: jsPDF): number {
  return doc.internal.pageSize.getWidth();
}

function pageHeight(doc: jsPDF): number {
  return doc.internal.pageSize.getHeight();
}

/** The PDF is a printed screen: dates read MM/DD/YYYY, as in a single report's PDF. */
function pdfCell(text: string): string {
  return text ? formatDate(text) : text;
}

function drawCover(doc: jsPDF, input: PackPdfInput, titles: readonly string[]): void {
  const width = pageWidth(doc) - LEFT * 2;
  doc.setTextColor(...INK);
  doc.setFontSize(12);
  doc.text(input.companyName, LEFT, 72);
  doc.setTextColor(...ACCENT);
  doc.setFontSize(26);
  doc.text("Month-end pack", LEFT, 110);
  doc.setTextColor(...INK);
  doc.setFontSize(16);
  doc.text(input.monthLabel, LEFT, 136);
  doc.setTextColor(...MUTED);
  doc.setFontSize(10);
  doc.text(`${input.basis} · ${input.currencyCode}`, LEFT, 156);
  doc.text(`Issued ${formatDateTime(input.issuedAt, input.timeZone)} by ${input.issuedBy}`, LEFT, 170);

  let y = 206;
  doc.setTextColor(...INK);
  doc.setFontSize(12);
  doc.text("How the reports tie", LEFT, y);
  y += 18;
  doc.setFontSize(9.5);
  if (input.checks.length === 0) {
    doc.setTextColor(...MUTED);
    doc.text("No tie can be checked with the reports in this pack.", LEFT, y);
    y += 16;
  }
  for (const c of input.checks) {
    const verdict = c.ties ? "Ties" : `Out by ${input.money(c.differenceMinor)}`;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...(c.ties ? ACCENT : DANGER));
    doc.text(verdict, LEFT, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...INK);
    const detail = `${c.label}: ${c.left.label} ${input.money(c.left.minor)}; ${c.right.label} ${input.money(c.right.minor)}.`;
    const lines: string[] = doc.splitTextToSize(detail, width - 78);
    doc.text(lines, LEFT + 78, y);
    y += lines.length * 12 + 6;
  }

  y += 14;
  doc.setFontSize(12);
  doc.setTextColor(...INK);
  doc.text("Reports in this pack", LEFT, y);
  y += 18;
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  for (const title of titles) {
    doc.text(title, LEFT, y);
    y += 13;
  }
}

function numeric(kind: string | undefined): boolean {
  return kind === "money" || kind === "number" || kind === "percent";
}

/**
 * Each column's width on the page, in the proportions the sheet gives its
 * columns (the widths its Excel export uses), except that no column is
 * narrower than what it must keep whole: a figure entire, and in a column of
 * text its longest word, so a date or an entry number never breaks over two
 * lines. A number broken in two is a number misread. The room comes from the
 * columns with room to spare. Null, to let the table size itself, when a
 * column carries no width or the page cannot hold every column's minimum.
 */
export function columnWidths(
  doc: jsPDF,
  columns: readonly ReportExportColumn[],
  cells: readonly string[][],
  fontSize: number,
): number[] | null {
  if (columns.length === 0 || columns.some((column) => !column.width)) return null;
  const available = pageWidth(doc) - LEFT * 2;
  const share = columns.reduce((sum, column) => sum + (column.width ?? 0), 0);
  doc.setFontSize(fontSize);
  const measure = (text: string) => doc.getTextWidth(text) + CELL_PADDING * 2 + 2;
  const minimum = columns.map((column, i) => {
    const pieces = (text: string) => (numeric(column.kind) ? [text] : text.split(/\s+/));
    const body = cells.reduce((max, row) => Math.max(max, ...pieces(row[i] ?? "").map(measure)), 0);
    // Headings are bold, a little wider than the body's type.
    const heading = Math.max(...column.header.split(/\s+/).map((word) => measure(word) * 1.1));
    return Math.max(body, heading);
  });
  const widths = columns.map((column, i) => Math.max((available * (column.width ?? 0)) / share, minimum[i]));
  const over = widths.reduce((sum, w) => sum + w, 0) - available;
  if (over <= 0) return widths;
  const slack = widths.reduce((sum, w, i) => sum + (w - minimum[i]), 0);
  if (slack < over) return null;
  return widths.map((w, i) => w - ((w - minimum[i]) * over) / slack);
}

function drawSection(doc: jsPDF, section: PackSection, currencyCode: string, monthLabel: string): void {
  doc.setTextColor(...ACCENT);
  doc.setFontSize(16);
  doc.text(section.title, LEFT, TOP + 40);
  if (!section.sheet) {
    doc.setTextColor(...DANGER);
    doc.setFontSize(10);
    const lines: string[] = doc.splitTextToSize(
      `This report could not be read for the pack${section.unavailable ? `: ${section.unavailable}` : ""}. The rest of the pack is complete.`,
      pageWidth(doc) - LEFT * 2,
    );
    doc.text(lines, LEFT, TOP + 64);
    return;
  }
  const sheet = section.sheet;
  doc.setTextColor(...MUTED);
  doc.setFontSize(9);
  doc.text(sheet.subtitle, LEFT, TOP + 56);
  const fontSize = sheet.columns.length > 6 ? 7 : 8;
  const cells = sheet.rows.map((row) =>
    sheet.columns.map((column) => pdfCell(formatExportCell(row[column.key] ?? null, column.kind ?? "text", currencyCode))),
  );
  const widths = columnWidths(doc, sheet.columns, cells, fontSize);
  const strong = new Set(sheet.strongRows ?? []);
  // A report with nothing in the month says so, rather than printing a heading over nothing.
  const body =
    cells.length === 0
      ? [[{ content: `Nothing to list for ${monthLabel}.`, colSpan: sheet.columns.length, styles: { halign: "left" as const, textColor: MUTED } }]]
      : cells;
  autoTable(doc, {
    startY: TOP + 68,
    // Room above for the running head and below for the footer, on every page the table runs to.
    margin: { top: TOP + 28, bottom: 48, left: LEFT, right: LEFT },
    head: [sheet.columns.map((column) => column.header)],
    body,
    theme: "grid",
    styles: { fontSize, cellPadding: CELL_PADDING, textColor: INK, overflow: "linebreak" },
    headStyles: { fillColor: ACCENT, textColor: [255, 255, 255] },
    columnStyles: Object.fromEntries(
      sheet.columns.map((column, index) => [
        index,
        { halign: numeric(column.kind) ? "right" : "left", ...(widths ? { cellWidth: widths[index] } : {}) },
      ]),
    ),
    didParseCell: (data) => {
      // A figure's heading sits over the figure: right-aligned like the column below it.
      if (data.section === "head" && numeric(sheet.columns[data.column.index]?.kind)) data.cell.styles.halign = "right";
      if (data.section === "body" && strong.has(data.row.index)) data.cell.styles.fontStyle = "bold";
    },
  });
  drawNotes(doc, sheet.notes ?? []);
}

/** A sheet's notes under its table, each kept whole on one page, as a single report's PDF prints them. */
function drawNotes(doc: jsPDF, notes: readonly { heading: string; text: string }[]): void {
  const width = pageWidth(doc) - LEFT * 2;
  const bottom = pageHeight(doc) - 48;
  let y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? TOP + 68) + 20;
  for (const note of notes) {
    const lines: string[] = doc.splitTextToSize(note.text, width);
    if (y + (lines.length + 1) * 12 > bottom) {
      doc.addPage();
      y = TOP + 40;
    }
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.text(note.heading, LEFT, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text(lines, LEFT, y + 13);
    y += 13 + lines.length * 12 + 10;
  }
}

function drawContents(doc: jsPDF, contents: readonly { title: string; page: number }[]): void {
  const right = pageWidth(doc) - LEFT;
  doc.setTextColor(...INK);
  doc.setFontSize(18);
  doc.text("Contents", LEFT, 80);
  doc.setFontSize(11);
  let y = 112;
  for (const item of contents) {
    doc.setTextColor(...INK);
    doc.text(item.title, LEFT, y);
    doc.setTextColor(...MUTED);
    doc.text(String(item.page), right, y, { align: "right" });
    doc.setDrawColor(226, 232, 240);
    doc.line(LEFT, y + 6, right, y + 6);
    y += 24;
  }
}

/** The pack as PDF bytes, with how many pages and where each report starts. */
export function buildPackPdf(input: PackPdfInput): PackPdf {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "letter" });
  drawCover(doc, input, input.sections.map((s) => s.title));

  // Each report from a fresh page; its pages are known once it is drawn.
  const spans: { title: string; first: number; last: number }[] = [];
  for (const section of input.sections) {
    doc.addPage();
    const first = doc.getNumberOfPages();
    drawSection(doc, section, input.currencyCode, input.monthLabel);
    spans.push({ title: section.title, first, last: doc.getNumberOfPages() });
  }

  // The contents page goes in as page 2, which moves every report one page on.
  doc.insertPage(2);
  doc.setPage(2);
  const contents = spans.map((s) => ({ title: s.title, page: s.first + 1 }));
  drawContents(doc, contents);

  const total = doc.getNumberOfPages();
  const issued = formatDateTime(input.issuedAt, input.timeZone);
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    const span = spans.find((s) => page >= s.first + 1 && page <= s.last + 1);
    if (span) {
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(`${input.companyName} · ${span.title} · ${input.monthLabel} · ${input.basis}`, LEFT, TOP - 8);
      doc.setDrawColor(226, 232, 240);
      doc.line(LEFT, TOP - 2, pageWidth(doc) - LEFT, TOP - 2);
    }
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Month-end pack · ${input.monthLabel} · Issued ${issued}`, LEFT, pageHeight(doc) - 24);
    doc.text(`Page ${page} of ${total}`, pageWidth(doc) - LEFT, pageHeight(doc) - 24, { align: "right" });
  }

  return { bytes: new Uint8Array(doc.output("arraybuffer")), pageCount: total, contents };
}
