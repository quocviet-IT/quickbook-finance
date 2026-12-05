import { describe, expect, it } from "vitest";
import {
  buildExceptionReport,
  CHECK_COUNT,
  CHECK_LABEL,
  exceptionReportSheet,
  reviewThresholds,
  transferThroughSentence,
  type ExceptionReportInput,
} from "@/lib/domain/exceptions";
import {
  documentsWithoutAttachment,
  duplicatePartyNames,
  partyNameKey,
  roundNumberJournals,
  sharedReference,
  transfersBookedThrough,
  type ReviewBankLine,
  type ReviewChartAccount,
  type ReviewDocument,
  type ReviewJournalLine,
  type ReviewLinePosting,
} from "@/lib/domain/exception-review-checks";

/**
 * The four checks added in 3.0.46, each with the case it must catch and the
 * cases it must leave alone. Every name, number and description here is made
 * up; the shapes follow what was found by hand in real books (two transfers
 * through a shareholder loan and one through Other Expenses, a check for stock
 * answered the same day by a deposit booked as a sale).
 */

const CHART: ReviewChartAccount[] = [
  { id: "gl-chk", accountType: "bank", isClearing: false },
  { id: "gl-sav", accountType: "bank", isClearing: false },
  { id: "gl-loan", accountType: "long_term_liability", isClearing: false },
  { id: "gl-other", accountType: "other_expense", isClearing: false },
  { id: "gl-cogs", accountType: "cost_of_goods_sold", isClearing: false },
  { id: "gl-sales", accountType: "income", isClearing: false },
  { id: "gl-clearing", accountType: "current_asset", isClearing: true },
  { id: "gl-transit", accountType: "current_asset", isClearing: false },
  { id: "gl-ap", accountType: "accounts_payable", isClearing: false },
];
const NAMES: Record<string, [string, string]> = {
  "gl-chk": ["1000", "Example Checking"],
  "gl-sav": ["1010", "Example Savings"],
  "gl-loan": ["2600", "Shareholder Loan"],
  "gl-other": ["7500", "Other Expenses"],
  "gl-cogs": ["5000", "Cost of Goods Sold"],
  "gl-sales": ["4000", "Sales"],
  "gl-clearing": ["1090", "Transfer Clearing"],
  "gl-transit": ["151", "Money in Transit"],
};
const BANKS = [
  { bankAccountId: "b-chk", accountId: "gl-chk", accountName: "Example Checking" },
  { bankAccountId: "b-sav", accountId: "gl-sav", accountName: "Example Savings" },
];

let seq = 0;
function line(over: Partial<ReviewBankLine>): ReviewBankLine {
  seq += 1;
  return {
    id: `line-${seq}`,
    bankAccountId: "b-chk",
    date: "2026-09-15",
    description: "",
    amountMinor: 0,
    status: "matched",
    ...over,
  };
}
function posted(lineId: string, accountId: string, entry = `je-${lineId}`): ReviewLinePosting {
  const [code, name] = NAMES[accountId] ?? ["9999", "Unnamed"];
  return { bankTransactionId: lineId, journalEntryId: entry, entryNumber: `JE-${entry}`, accountId, accountCode: code, accountName: name };
}

const FLOOR = 100_000; // $1,000.00

function run(lines: ReviewBankLine[], postings: ReviewLinePosting[], from = "2026-09-01", to = "2026-10-31") {
  return transfersBookedThrough({ lines, postings, banks: BANKS, chart: CHART, from, to, floorMinor: FLOOR });
}

describe("transfersBookedThrough", () => {
  it("finds a transfer booked through the shareholder loan on both sides, with the shared confirmation", () => {
    const out = line({ amountMinor: -325_000, date: "2026-09-22", description: "ACH transfer to EXAMPLE CO Confirmation# q7m2k9z4w" });
    const inn = line({ bankAccountId: "b-sav", amountMinor: 325_000, date: "2026-09-23", description: "EXAMPLE BANK P2P q7m2k9z4w" });
    const groups = run([out, inn], [posted(out.id, "gl-loan"), posted(inn.id, "gl-loan")]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ outLabel: "2600 Shareholder Loan", inLabel: "2600 Shareholder Loan", totalMinor: 325_000 });
    expect(groups[0].rows).toHaveLength(1);
    expect(groups[0].rows[0]).toMatchObject({
      amountMinor: 325_000,
      daysApart: 1,
      sharedReference: "Q7M2K9Z4W",
      out: { lineId: out.id, accountName: "Example Checking", date: "2026-09-22", booking: { kind: "through", entryNumber: `JE-je-${out.id}` } },
      in: { lineId: inn.id, accountName: "Example Savings", date: "2026-09-23", booking: { kind: "through" } },
    });
  });

  it("finds a check for stock answered the same day by a deposit booked as a sale, as its own group", () => {
    const loanOut = line({ amountMinor: -1_150_000, date: "2026-10-13" });
    const loanIn = line({ bankAccountId: "b-sav", amountMinor: 1_150_000, date: "2026-10-14" });
    const stockOut = line({ amountMinor: -1_750_000, date: "2026-10-15", description: "Inventory Purchase CHECK" });
    const saleIn = line({ bankAccountId: "b-sav", amountMinor: 1_750_000, date: "2026-10-15", description: "REMOTE ONLINE DEPOSIT" });
    const groups = run(
      [loanOut, loanIn, stockOut, saleIn],
      [posted(loanOut.id, "gl-loan"), posted(loanIn.id, "gl-loan"), posted(stockOut.id, "gl-cogs"), posted(saleIn.id, "gl-sales")],
    );
    expect(groups.map((g) => `${g.outLabel} -> ${g.inLabel}`)).toEqual([
      // Equal counts: the larger total first.
      "5000 Cost of Goods Sold -> 4000 Sales",
      "2600 Shareholder Loan -> 2600 Shareholder Loan",
    ]);
    expect(groups[0].rows[0]).toMatchObject({ daysApart: 0, sharedReference: null });
  });

  it("orders groups by how many transfers they hold, and rows within a group by date", () => {
    const pairs = [
      ["2026-09-20", 200_000],
      ["2026-09-05", 400_000],
    ] as const;
    const lines: ReviewBankLine[] = [];
    const postings: ReviewLinePosting[] = [];
    for (const [date, amount] of pairs) {
      const o = line({ amountMinor: -amount, date });
      const i = line({ bankAccountId: "b-sav", amountMinor: amount, date });
      lines.push(o, i);
      postings.push(posted(o.id, "gl-loan"), posted(i.id, "gl-loan"));
    }
    const o = line({ amountMinor: -9_000_000, date: "2026-09-10" });
    const i = line({ bankAccountId: "b-sav", amountMinor: 9_000_000, date: "2026-09-10" });
    lines.push(o, i);
    postings.push(posted(o.id, "gl-other"), posted(i.id, "gl-other"));
    const groups = run(lines, postings);
    expect(groups[0].rows.map((r) => r.out.date)).toEqual(["2026-09-05", "2026-09-20"]);
    expect(groups[0].totalMinor).toBe(600_000);
    expect(groups[1].outLabel).toBe("7500 Other Expenses");
  });

  it("leaves alone a transfer booked to the other bank account", () => {
    const out = line({ amountMinor: -500_000 });
    const inn = line({ bankAccountId: "b-sav", amountMinor: 500_000 });
    expect(run([out, inn], [posted(out.id, "gl-sav", "t"), posted(inn.id, "gl-chk", "t")])).toEqual([]);
  });

  it("leaves alone a transfer routed through a clearing or other asset account on both sides", () => {
    const a = line({ amountMinor: -500_000 });
    const b = line({ bankAccountId: "b-sav", amountMinor: 500_000 });
    const c = line({ amountMinor: -700_000 });
    const d = line({ bankAccountId: "b-sav", amountMinor: 700_000 });
    const postings = [posted(a.id, "gl-clearing"), posted(b.id, "gl-clearing"), posted(c.id, "gl-transit"), posted(d.id, "gl-transit")];
    expect(run([a, b, c, d], postings)).toEqual([]);
  });

  it("asks about a pair when one side is through a loan and the other still waits to be categorized", () => {
    const out = line({ amountMinor: -500_000 });
    const inn = line({ bankAccountId: "b-sav", amountMinor: 500_000, status: "unmatched" });
    const groups = run([out, inn], [posted(out.id, "gl-loan")]);
    expect(groups).toHaveLength(1);
    expect(groups[0].inLabel).toBe("Not yet categorized");
    expect(groups[0].rows[0].in.booking).toEqual({ kind: "waiting" });
  });

  it("leaves alone a pair where neither side was booked yet", () => {
    const out = line({ amountMinor: -500_000, status: "unmatched" });
    const inn = line({ bankAccountId: "b-sav", amountMinor: 500_000, status: "unmatched" });
    expect(run([out, inn], [])).toEqual([]);
  });

  it("leaves alone a pair where one side was settled against a document", () => {
    // Matched, but not by a posting this check can read: a customer payment, a bill payment.
    const out = line({ amountMinor: -500_000 });
    const inn = line({ bankAccountId: "b-sav", amountMinor: 500_000, status: "matched" });
    expect(run([out, inn], [posted(out.id, "gl-loan")])).toEqual([]);
  });

  it("leaves out pairs under the floor, more than three days apart, on one account, or the same direction", () => {
    const small = [line({ amountMinor: -4_000 }), line({ bankAccountId: "b-sav", amountMinor: 4_000 })];
    const far = [line({ amountMinor: -500_000, date: "2026-09-01" }), line({ bankAccountId: "b-sav", amountMinor: 500_000, date: "2026-09-05" })];
    const same = [line({ amountMinor: -600_000 }), line({ amountMinor: 600_000 })];
    const both = [line({ amountMinor: -800_000 }), line({ bankAccountId: "b-sav", amountMinor: -800_000 })];
    const lines = [...small, ...far, ...same, ...both];
    expect(run(lines, lines.map((l) => posted(l.id, "gl-loan")))).toEqual([]);
  });

  it("does not guess when a line could pair with more than one other line", () => {
    const out = line({ amountMinor: -500_000 });
    const in1 = line({ bankAccountId: "b-sav", amountMinor: 500_000, date: "2026-09-15" });
    const in2 = line({ bankAccountId: "b-sav", amountMinor: 500_000, date: "2026-09-16" });
    const lines = [out, in1, in2];
    expect(run(lines, lines.map((l) => posted(l.id, "gl-loan")))).toEqual([]);
  });

  it("asks only about money that left inside the period, while pairing with a line just outside it", () => {
    const inside = line({ amountMinor: -500_000, date: "2026-10-31" });
    const after = line({ bankAccountId: "b-sav", amountMinor: 500_000, date: "2026-11-02" });
    const before = line({ amountMinor: -700_000, date: "2026-08-31" });
    const firstDay = line({ bankAccountId: "b-sav", amountMinor: 700_000, date: "2026-09-01" });
    const lines = [inside, after, before, firstDay];
    const groups = run(lines, lines.map((l) => posted(l.id, "gl-loan")));
    expect(groups.flatMap((g) => g.rows.map((r) => r.out.date))).toEqual(["2026-10-31"]);
  });

  it("ignores lines marked ignored", () => {
    const out = line({ amountMinor: -500_000 });
    const inn = line({ bankAccountId: "b-sav", amountMinor: 500_000, status: "ignored" });
    expect(run([out, inn], [posted(out.id, "gl-loan")])).toEqual([]);
  });
});

describe("sharedReference", () => {
  it("returns the longest token both descriptions carry, ignoring masked account numbers and short numbers", () => {
    expect(sharedReference("Online ACH Payment 55501234567 To EX (_########0000)", "EXAMPLE DES:ACH Pmt ID:55501234567 CO ID:5550001111")).toBe("55501234567");
    expect(sharedReference("Transfer to CHK 4471", "Transfer from SAV 4471")).toBeNull();
    expect(sharedReference("ID:XXXXX123987", "ID:XXXXX123987")).toBeNull();
    expect(sharedReference("", "anything 123456")).toBeNull();
  });
});

describe("duplicatePartyNames", () => {
  it("treats names alike once capitals, punctuation, spacing, accents and Inc/LLC/Co endings are set aside", () => {
    expect(partyNameKey("Example Supply, Inc.")).toBe(partyNameKey("EXAMPLE  SUPPLY"));
    expect(partyNameKey("Café Démo LLC")).toBe(partyNameKey("cafe demo"));
    expect(partyNameKey("A & B Metals Co.")).toBe(partyNameKey("A and B Metals"));
    expect(partyNameKey("The Sample Company")).toBe(partyNameKey("Sample"));
    expect(partyNameKey("Sample East")).not.toBe(partyNameKey("Sample West"));
  });

  it("groups customers with customers and vendors with vendors, never one with the other", () => {
    const groups = duplicatePartyNames(
      [
        { id: "c1", name: "Example Supply, Inc.", isActive: true },
        { id: "c2", name: "EXAMPLE SUPPLY", isActive: false },
        { id: "c3", name: "Demo Retail", isActive: true },
      ],
      [
        { id: "v1", name: "Demo Retail LLC", isActive: true },
        { id: "v2", name: "Sample Gems", isActive: true },
        { id: "v3", name: "sample gems", isActive: true },
      ],
    );
    expect(groups.map((g) => [g.kind, g.parties.map((p) => p.id)])).toEqual([
      ["customer", ["c1", "c2"]],
      ["vendor", ["v2", "v3"]],
    ]);
  });

  it("does not group blank names", () => {
    expect(duplicatePartyNames([{ id: "c1", name: " ", isActive: true }, { id: "c2", name: "--", isActive: true }], [])).toEqual([]);
  });
});

function jl(entryId: string, accountId: string, debitMinor: number, over: Partial<ReviewJournalLine> = {}): ReviewJournalLine {
  const chart = CHART.find((a) => a.id === accountId);
  return {
    entryId,
    entryNumber: `JE-${entryId}`,
    entryDate: "2026-09-30",
    description: `Adjustment ${entryId}`,
    accountId,
    accountName: (NAMES[accountId] ?? ["", "Accrued Expenses"])[1],
    accountType: chart?.accountType ?? "current_liability",
    isClearing: chart?.isClearing ?? false,
    debitMinor,
    ...over,
  };
}

describe("roundNumberJournals", () => {
  const THRESHOLD = 500_000; // $5,000.00
  const ROUND = 100_000; // $1,000.00

  it("lists a manual entry for an exact multiple of a thousand from the threshold, touching no money account", () => {
    const rows = roundNumberJournals(
      [jl("a", "gl-other", 1_000_000), jl("a", "gl-accrued", 0)],
      new Set(),
      THRESHOLD,
      ROUND,
    );
    expect(rows).toEqual([
      {
        entryId: "a",
        entryNumber: "JE-a",
        entryDate: "2026-09-30",
        description: "Adjustment a",
        amountMinor: 1_000_000,
        accounts: ["Other Expenses", "Accrued Expenses"],
      },
    ]);
  });

  it("leaves out entries below the threshold, not a round thousand, touching a bank, card or clearing account, or reversed", () => {
    const lines = [
      jl("small", "gl-other", 400_000),
      jl("odd", "gl-other", 1_250_050),
      jl("bank", "gl-other", 1_000_000),
      jl("bank", "gl-chk", 0),
      jl("clear", "gl-other", 1_000_000),
      jl("clear", "gl-clearing", 0),
      jl("rev", "gl-other", 2_000_000),
    ];
    expect(roundNumberJournals(lines, new Set(["rev"]), THRESHOLD, ROUND)).toEqual([]);
  });

  it("sorts the largest first", () => {
    const rows = roundNumberJournals([jl("a", "gl-other", 600_000), jl("b", "gl-other", 3_000_000)], new Set(), THRESHOLD, ROUND);
    expect(rows.map((r) => r.entryId)).toEqual(["b", "a"]);
  });
});

function doc(over: Partial<ReviewDocument>): ReviewDocument {
  return {
    kind: "bill",
    id: "d1",
    number: "BILL-0001",
    date: "2026-09-10",
    partyName: "Example Supply",
    totalMinor: 300_000,
    journalEntryId: "je-d1",
    status: "open",
    ...over,
  };
}

describe("documentsWithoutAttachment", () => {
  const THRESHOLD = 250_000; // $2,500.00

  it("lists posted bills and expenses from the threshold with nothing attached, largest first", () => {
    const rows = documentsWithoutAttachment(
      [
        doc({ id: "b1", totalMinor: 300_000 }),
        doc({ kind: "expense", id: "e1", number: "EXP-0001", totalMinor: 900_000, status: "posted" }),
        doc({ id: "b2", totalMinor: 400_000 }),
      ],
      new Set(["bill:b2"]),
      THRESHOLD,
    );
    expect(rows.map((r) => `${r.kind}:${r.id}`)).toEqual(["expense:e1", "bill:b1"]);
  });

  it("leaves out drafts, voided documents and anything under the threshold", () => {
    const rows = documentsWithoutAttachment(
      [doc({ id: "d", status: "draft" }), doc({ id: "v", status: "void" }), doc({ kind: "expense", id: "x", status: "void" }), doc({ id: "s", totalMinor: 249_999 })],
      new Set(),
      THRESHOLD,
    );
    expect(rows).toEqual([]);
  });

  it("keys the attachment by kind, so an expense's file does not count for a bill with the same id", () => {
    const rows = documentsWithoutAttachment([doc({ id: "same" })], new Set(["expense:same"]), THRESHOLD);
    expect(rows).toHaveLength(1);
  });
});

function reportInput(over: Partial<ExceptionReportInput> = {}): ExceptionReportInput {
  return {
    from: "2026-09-01",
    to: "2026-10-31",
    today: "2026-11-05",
    accounts: [],
    bankAccounts: BANKS.map((b) => ({ ...b, lastReconciledDate: null })),
    yearTotals: [],
    entriesInRange: [],
    entriesAfterToday: [],
    paymentReferences: [],
    unavailable: [],
    ...over,
  };
}

describe("the four checks in the report and its export", () => {
  const META = { companyName: "Example Co", currencyCode: "USD", decimals: 2, from: "2026-09-01", to: "2026-10-31" };

  it("runs seventeen checks, one per label", () => {
    expect(CHECK_COUNT).toBe(17);
    expect(buildExceptionReport(reportInput()).checksRun).toBe(17);
  });

  it("counts each transfer, round entry, document and name group among the questions raised", () => {
    const out = line({ amountMinor: -325_000, date: "2026-09-22" });
    const inn = line({ bankAccountId: "b-sav", amountMinor: 325_000, date: "2026-09-23" });
    const report = buildExceptionReport(
      reportInput({
        chart: CHART,
        bankLines: [out, inn],
        linePostings: [posted(out.id, "gl-loan"), posted(inn.id, "gl-loan")],
        manualJournalLines: [jl("a", "gl-other", 1_000_000), jl("a", "gl-accrued", 0)],
        documents: [doc({ id: "b1" })],
        customers: [
          { id: "c1", name: "Demo", isActive: true },
          { id: "c2", name: "DEMO", isActive: true },
        ],
      }),
    );
    expect(report.transferThrough).toHaveLength(1);
    expect(report.roundJournal).toHaveLength(1);
    expect(report.noAttachment).toHaveLength(1);
    expect(report.duplicateNames).toHaveLength(1);
    expect(report.questionsRaised).toBe(4);
    expect(report.thresholds).toEqual(reviewThresholds({ roundJournal: 5_000, noAttachment: 2_500 }, 2));
  });

  it("finds nothing in a check whose data could not be read, even with rows in hand", () => {
    const out = line({ amountMinor: -325_000, date: "2026-09-22" });
    const inn = line({ bankAccountId: "b-sav", amountMinor: 325_000, date: "2026-09-23", status: "unmatched" });
    const report = buildExceptionReport(
      reportInput({ chart: CHART, bankLines: [out, inn], linePostings: [posted(out.id, "gl-loan")], unavailable: ["transferThrough"] }),
    );
    expect(report.transferThrough).toEqual([]);
    expect(report.questionsRaised).toBe(0);
  });

  it("exports a row for each, and says why a check could not run when there is a reason", () => {
    const out = line({ amountMinor: -325_000, date: "2026-09-22", description: "ACH Confirmation# q7m2k9z4w" });
    const inn = line({ bankAccountId: "b-sav", amountMinor: 325_000, date: "2026-09-23", description: "P2P q7m2k9z4w", status: "unmatched" });
    const report = buildExceptionReport(
      reportInput({
        chart: CHART,
        bankLines: [out, inn],
        linePostings: [posted(out.id, "gl-loan", "000412")],
        manualJournalLines: [jl("a", "gl-other", 1_000_000), jl("a", "gl-accrued", 0)],
        customers: [
          { id: "c1", name: "Demo", isActive: true },
          { id: "c2", name: "DEMO", isActive: false },
        ],
        unavailable: ["noAttachment"],
        unavailableReasons: { noAttachment: "your role cannot see attached documents" },
      }),
    );
    const sheet = exceptionReportSheet(report, META);
    const rowsFor = (check: keyof typeof CHECK_LABEL) => sheet.rows.filter((r) => r.check === CHECK_LABEL[check]);
    expect(rowsFor("transferThrough")).toEqual([
      {
        check: CHECK_LABEL.transferThrough,
        date: "2026-09-22",
        type: "Transfer",
        name: "Example Checking (JE-000412) to Example Savings (not yet categorized), 1 day apart, confirmation Q7M2K9Z4W.",
        account: "Out: 2600 Shareholder Loan; in: Not yet categorized",
        amount: 3250,
      },
    ]);
    expect(rowsFor("roundJournal")).toEqual([
      { check: CHECK_LABEL.roundJournal, date: "2026-09-30", type: "Journal entry JE-a", name: "Adjustment a", account: "Other Expenses / Accrued Expenses", amount: 10000 },
    ]);
    expect(rowsFor("duplicateNames").map((r) => [r.type, r.name, r.account])).toEqual([
      ["Customer", "Demo", "Entered 2 times"],
      ["Customer", "DEMO (inactive)", "Entered 2 times"],
    ]);
    expect(rowsFor("noAttachment")).toEqual([
      { check: CHECK_LABEL.noAttachment, date: "", type: "", name: "Could not run: your role cannot see attached documents", account: "", amount: null },
    ]);
  });

  it("says the same day when both sides are dated alike", () => {
    const report = buildExceptionReport(
      reportInput({
        chart: CHART,
        bankLines: [line({ amountMinor: -500_000, date: "2026-10-08" }), line({ bankAccountId: "b-sav", amountMinor: 500_000, date: "2026-10-08" })],
        linePostings: [],
      }),
    );
    // Neither side booked: nothing to ask. Booked through the loan, it reads "the same day".
    expect(report.transferThrough).toEqual([]);
    const o = line({ amountMinor: -500_000, date: "2026-10-08" });
    const i = line({ bankAccountId: "b-sav", amountMinor: 500_000, date: "2026-10-08" });
    const again = buildExceptionReport(reportInput({ chart: CHART, bankLines: [o, i], linePostings: [posted(o.id, "gl-loan", "1"), posted(i.id, "gl-loan", "2")] }));
    expect(transferThroughSentence(again.transferThrough[0].rows[0])).toBe("Example Checking (JE-1) to Example Savings (JE-2), the same day.");
  });
});
