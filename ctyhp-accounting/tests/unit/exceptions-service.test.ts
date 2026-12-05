import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getExceptionReport, NO_DOCUMENTS_PERMISSION } from "@/lib/services/exceptions";

/**
 * The `unavailable` mechanism, which is where this branch's worst bugs lived.
 *
 * `getExceptionReport` reads thirteen checks' worth of data behind `readOr`,
 * which is supposed to tag exactly the checks a failed read affects — no
 * more, no fewer — and let the rest of the report through untouched. Each
 * test here fails exactly one read and inspects what got tagged, because a
 * tag that is wrong in either direction is a report that lies: naming too few
 * checks hides a section rendering on bad data, and naming too many hides
 * working sections behind "could not run" for no reason.
 *
 * The stub Supabase client below answers every table and RPC this service
 * reads, each configurable independently to succeed with rows or fail with
 * an error — everything defaults to an empty, successful read, so a test only
 * has to say what is different.
 */

type Row = Record<string, unknown>;
type Source = Row[] | Error;

interface ReaderConfig {
  accounts: Source;
  ledgerBalances: Source;
  txnInRange: Source;
  txnAfterToday: Source;
  bankAccounts: Source;
  lastReconciled: Source;
  earliestEntry: Source;
  customerPayments: Source;
  vendorPayments: Source;
  journalLines: Source;
  monthlyBalances: Source;
  reconciliationLines: Source;
  bankStanding: Source;
  reconciliationChanges: Source;
  transferRows: Source;
  clearingStanding: Source;
  statementOverrides: Source;
  actors: Source;
  companySettings: Source;
  /* The 3.0.46 checks. */
  currencies: Source;
  bankLines: Source;
  linePostings: Source;
  customers: Source;
  vendors: Source;
  bills: Source;
  expenses: Source;
  attachments: Source;
  /** What `acc_has_permission('documents.read')` answers. */
  canReadDocuments: boolean | Error;
}

function defaultConfig(): ReaderConfig {
  return {
    accounts: [],
    ledgerBalances: [],
    txnInRange: [],
    txnAfterToday: [],
    bankAccounts: [],
    lastReconciled: [],
    earliestEntry: [],
    customerPayments: [],
    vendorPayments: [],
    journalLines: [],
    monthlyBalances: [],
    reconciliationLines: [],
    bankStanding: [],
    reconciliationChanges: [],
    transferRows: [],
    clearingStanding: [],
    statementOverrides: [],
    actors: [],
    companySettings: [],
    currencies: [{ code: "USD", decimal_places: 2, is_base: true }],
    bankLines: [],
    linePostings: [],
    customers: [],
    vendors: [],
    bills: [],
    expenses: [],
    attachments: [],
    canReadDocuments: true,
  };
}

function resultOf(source: Source): { data: Row[] | null; error: { message: string } | null } {
  if (source instanceof Error) return { data: null, error: { message: source.message } };
  return { data: source, error: null };
}

/**
 * One page of a source, the way `.range(from, to)` returns it: inclusive at
 * both ends. Returning the whole source regardless would make any paging loop
 * see a full page forever, so a fixture of a thousand rows or more would hang
 * the suite instead of failing it.
 */
function pageOf(source: Source, from: number, to: number) {
  return source instanceof Error ? resultOf(source) : resultOf(source.slice(from, to + 1));
}

/** Every method this service calls on a query, chainable, resolving on `limit` or `range`. */
interface Chain {
  select: (columns?: string) => Chain;
  eq: (column: string, value: unknown) => Chain;
  not: (column: string, operator: string, value: unknown) => Chain;
  in: (column: string, values: readonly string[]) => Chain;
  lte: (column: string, value: unknown) => Chain;
  gte: (column: string, value: unknown) => Chain;
  is: (column: string, value: unknown) => Chain;
  or: (filters: string) => Chain;
  order: (column: string, options?: unknown) => Chain;
  limit: (count: number) => Promise<{ data: Row[] | null; error: { message: string } | null }>;
  range: (from: number, to: number) => Promise<{ data: Row[] | null; error: { message: string } | null }>;
  /** A read that never asks for a range, as `listBankAccounts` does: `await` gets everything. */
  then: (resolve: (value: { data: Row[] | null; error: { message: string } | null }) => unknown) => unknown;
}

function chainFor(source: Source): Chain {
  const builder: Chain = {
    select: () => builder,
    eq: () => builder,
    not: () => builder,
    in: () => builder,
    lte: () => builder,
    gte: () => builder,
    is: () => builder,
    or: () => builder,
    order: () => builder,
    limit: async () => resultOf(source),
    range: async (from: number, to: number) => pageOf(source, from, to),
    then: (resolve) => resolve(resultOf(source)),
  };
  return builder;
}

/** `getCurrentCompanySettings` reads the newest settings row with `.limit(1).maybeSingle()`. */
function settingsChain(source: Source) {
  const builder = {
    select: () => builder,
    order: () => builder,
    limit: () => builder,
    maybeSingle: async () => {
      if (source instanceof Error) return { data: null, error: { message: source.message } };
      return { data: source[0] ?? null, error: null };
    },
  };
  return builder as unknown as Chain;
}

function fakeClient(overrides: Partial<ReaderConfig> = {}, calls: string[] = []): SupabaseClient {
  const c: ReaderConfig = { ...defaultConfig(), ...overrides };

  const sb = {
    from(table: string): Chain {
      calls.push(table);
      switch (table) {
        case "acc_currency":
          return chainFor(c.currencies);
        case "acc_bank_transaction":
          return chainFor(c.bankLines);
        case "acc_customer":
          return chainFor(c.customers);
        case "acc_vendor":
          return chainFor(c.vendors);
        case "acc_bill":
          return chainFor(c.bills);
        case "acc_expense":
          return chainFor(c.expenses);
        case "acc_document_attachment":
          return chainFor(c.attachments);
        case "acc_account":
          return chainFor(c.accounts);
        case "acc_bank_account":
          return chainFor(c.bankAccounts);
        case "acc_statement_reconciliation":
          return chainFor(c.lastReconciled);
        case "acc_journal_entry":
          return chainFor(c.earliestEntry);
        case "acc_payment":
          return chainFor(c.customerPayments);
        case "acc_bill_payment":
          return chainFor(c.vendorPayments);
        case "acc_journal_line":
          return chainFor(c.journalLines);
        case "acc_reconciliation_line":
          return chainFor(c.reconciliationLines);
        case "acc_company_setting_version":
          return settingsChain(c.companySettings);
        case "acc_journal_reversal_link":
          return chainFor([]);
        default:
          throw new Error(`fakeClient: unhandled table "${table}"`);
      }
    },
    rpc(name: string, args: Record<string, unknown>) {
      calls.push(`rpc:${name}`);
      if (name === "acc_has_permission") {
        return c.canReadDocuments instanceof Error
          ? { data: null, error: { message: c.canReadDocuments.message } }
          : { data: c.canReadDocuments, error: null };
      }
      if (name === "acc_bank_transaction_postings") {
        const ordered = { order: () => ordered, range: async (from: number, to: number) => pageOf(c.linePostings, from, to) };
        return { in: () => ordered };
      }
      // `reports.ts` pages every set-returning RPC with `.range()`, which
      // supabase-js's builder allows on an rpc call as on a select. This stub
      // models only `.range()`, not a bare `await`: every RPC read in this
      // service goes through the paging helper, which always calls it.
      const paged = (source: Source) => ({
        range: async (from: number, to: number) => pageOf(source, from, to),
      });
      if (name === "acc_ledger_balances") return paged(c.ledgerBalances);
      if (name === "acc_transaction_list") {
        // The same RPC serves two different reads here — entries in range and
        // entries after today — told apart the only way the caller can: the
        // `p_to` it sent. The future-dated read is the one that runs to
        // "9999-12-31".
        return paged(args.p_to === "9999-12-31" ? c.txnAfterToday : c.txnInRange);
      }
      if (name === "acc_monthly_ledger_balances") return paged(c.monthlyBalances);
      if (name === "acc_statement_overrides") return { order: () => ({ order: () => paged(c.statementOverrides) }) };
      if (name === "acc_actor_directory") return resultOf(c.actors);
      if (name === "acc_reconciliation_changes") return { order: () => paged(c.reconciliationChanges) };
      if (name === "acc_transfer_legs") return { order: () => ({ order: () => ({ order: () => paged(c.transferRows) }) }) };
      if (name === "acc_clearing_standing") return { order: () => paged(c.clearingStanding) };
      if (name === "acc_bank_standing") {
        const ordered = { order: () => paged(c.bankStanding) };
        return ordered;
      }
      throw new Error(`fakeClient: unhandled rpc "${name}"`);
    },
  };
  return sb as unknown as SupabaseClient;
}

const CLEARING_ACCOUNT = { id: "u1", is_contra: false, is_clearing: true, detail_type: "undeposited_funds" };
const CLEARING_LEDGER = {
  account_id: "u1",
  account_code: "1250",
  name: "Card Settlements",
  account_type: "current_asset",
  debit_base: 500_000,
  credit_base: 0,
};
const CLEARING_STANDING = {
  account_id: "u1",
  balance_minor: "500000",
  last_movement_date: "2025-12-30",
  open_count: 7,
  open_oldest_date: "2025-12-05",
  open_minor: "500000",
};
const HOLDING_LEDGER = {
  account_id: "h1",
  account_code: "9000",
  name: "Uncategorized Expense",
  account_type: "expense",
  debit_base: 250_000,
  credit_base: 0,
};

const FROM = "2026-01-01";
const TO = "2026-09-26";
const TODAY = "2026-09-26";

describe("getExceptionReport: the unavailable mechanism", () => {
  it("tags both checkNumber and duplicates when the payment-references read fails", async () => {
    // Design §5 requires both. A payment reference feeds two checks: the
    // clash-by-check-number check directly, and the duplicate-entry check
    // through the reference it joins by. Losing either tag would mean one of
    // those two sections renders on data that silently fell back to blank.
    const sb = fakeClient({ customerPayments: new Error("acc_payment unreachable") });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["checkNumber", "duplicates"]);
  });

  it("tags all four balance checks when the ledger-balances read fails", async () => {
    const sb = fakeClient({ ledgerBalances: new Error("acc_ledger_balances unreachable") });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["clearing", "wrongWay", "holding", "unreconciled"]);
  });

  it("tags only futureDated when the future-dated read fails, and the other checks still run", async () => {
    const sb = fakeClient({
      txnAfterToday: new Error("acc_transaction_list unreachable"),
      ledgerBalances: [
        {
          account_id: "h1",
          account_code: "9000",
          name: "Uncategorized Expense",
          account_type: "expense",
          debit_base: 250_000,
          credit_base: 0,
        },
      ],
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["futureDated"]);
    // Proof that the other seven were not degraded by the same failure: this
    // one found exactly what its own data said to find.
    expect(report.holding).toHaveLength(1);
    expect(report.holding[0].balanceMinor).toBe(250_000);
  });

  it("tags only the clearing check when the standing cannot be read, and the other checks still run", async () => {
    const sb = fakeClient({
      accounts: [CLEARING_ACCOUNT],
      ledgerBalances: [CLEARING_LEDGER, HOLDING_LEDGER],
      clearingStanding: new Error("acc_clearing_standing unreachable"),
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["clearing"]);
    expect(report.clearing).toEqual([]);
    expect(report.holding).toHaveLength(1);
  });

  it("lists a ticked clearing account from its balance and its standing, and leaves out one that is not ticked", async () => {
    const sb = fakeClient({
      accounts: [CLEARING_ACCOUNT, { id: "u2", is_contra: false, is_clearing: false, detail_type: "undeposited_funds" }],
      ledgerBalances: [
        CLEARING_LEDGER,
        { ...CLEARING_LEDGER, account_id: "u2", account_code: "1211", name: "Undeposited Funds" },
      ],
      clearingStanding: [CLEARING_STANDING],
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual([]);
    expect(report.clearing).toHaveLength(1);
    expect(report.clearing[0]).toMatchObject({
      accountId: "u1",
      accountCode: "1250",
      balanceMinor: 500_000,
      leftStanding: true,
      itemNoun: "receipts",
    });
    expect(report.clearing[0].standing).toMatchObject({ openCount: 7, openOldestDate: "2025-12-05" });
    expect(report.questionsRaised).toBe(1);
  });

  it("names nothing as unavailable when every read succeeds", async () => {
    const sb = fakeClient();
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual([]);
    expect(report.unavailableReasons).toEqual({});
    expect(report.checksRun).toBe(17);
  });

  it("tags the checks that read journal lines, and only them, when the lines cannot be read", async () => {
    // The statement checks share one read of every bank account's lines, so
    // neither can claim "nothing found" when it fails. Since 2.98 the check
    // numbers read manual journal lines too, and the duplicates check keys on
    // those references, so both are tagged with them; since 3.0.46 the
    // round-figure check reads manual journal lines as well. No other check is
    // taken down with it.
    const sb = fakeClient({
      bankAccounts: [BANK],
      journalLines: new Error("acc_journal_line unreachable"),
      ledgerBalances: [
        {
          account_id: "h1",
          account_code: "9000",
          name: "Uncategorized Expense",
          account_type: "expense",
          debit_base: 250_000,
          credit_base: 0,
        },
      ],
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect([...report.unavailable].sort()).toEqual(["belowZero", "checkNumber", "duplicates", "roundJournal", "statementBalance"]);
    expect(report.holding).toHaveLength(1);
    expect(report.statementBalance).toEqual([]);
    expect(report.belowZero).toEqual([]);
  });

  it("finds a bank account below zero from its own lines", async () => {
    const sb = fakeClient({
      bankAccounts: [BANK],
      journalLines: [
        journalLine("l1", "e1", "2026-01-01", 1_000, 0),
        journalLine("l2", "e2", "2026-01-03", 0, 5_000),
      ],
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual([]);
    expect(report.belowZero).toEqual([
      {
        bankAccountId: "bank-1",
        accountName: "Operating Checking",
        nowMinor: -4_000,
        worstMinor: null,
        worstDate: null,
        lastStatementDate: null,
        outstandingCount: 1,
      },
    ]);
    expect(report.statementBalance).toEqual([]);
    expect(report.questionsRaised).toBeGreaterThanOrEqual(1);
  });
});

const BANK = {
  id: "bank-1",
  account_id: "gl-1",
  bank_name: "First Test Bank",
  created_at: "2026-01-01T00:00:00Z",
  acc_account: { name: "Operating Checking" },
};

function journalLine(id: string, entryId: string, date: string, debit: number, credit: number): Row {
  return {
    id,
    debit_minor: debit,
    credit_minor: credit,
    amount_base_minor: debit || credit,
    acc_journal_entry: { id: entryId, entry_number: `JE-${id}`, entry_date: date, source_type: "manual" },
  };
}

describe("getExceptionReport: the bank standing read", () => {
  const LEDGER = {
    account_id: "gl-1",
    account_code: "1000",
    name: "Operating Checking",
    account_type: "bank",
    debit_base: 120_000,
    credit_base: 0,
  };
  const STANDING = {
    bank_account_id: "bank-1",
    since_count: 3,
    since_net_minor: -4_500,
    void_ticked_count: 2,
    void_ticked_minor: 9_900,
    void_reconciliation_date: "2026-06-30",
  };

  const CHANGE = {
    change_key: "voided:rec-1:e-1",
    reconciliation_id: "rec-1",
    bank_account_id: "bank-1",
    statement_ending_date: "2026-06-30",
    completed_at: "2026-07-02T10:00:00Z",
    kind: "voided",
    entry_id: "e-1",
    entry_number: "JE-900001",
    entry_date: "2026-06-12",
    signed_minor: "9900",
  };

  it("fills the since figures from the standing read and the changed reconciliations from their own read", async () => {
    const sb = fakeClient({ bankAccounts: [BANK], ledgerBalances: [LEDGER], bankStanding: [STANDING], reconciliationChanges: [CHANGE] });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual([]);
    expect(report.noLongerAgree).toHaveLength(1);
    expect(report.noLongerAgree[0]).toMatchObject({
      reconciliationId: "rec-1",
      accountName: "Operating Checking",
      statementEndingDate: "2026-06-30",
      items: [{ kind: "voided", entryNumber: "JE-900001" }],
    });
    expect(report.unreconciled).toHaveLength(1);
    expect(report.unreconciled[0]).toMatchObject({ sinceCount: 3, sinceNetMinor: -4_500 });
  });

  it("tags only the no-longer-agree check when the changes cannot be read", async () => {
    const sb = fakeClient({
      bankAccounts: [BANK],
      ledgerBalances: [LEDGER],
      bankStanding: [STANDING],
      reconciliationChanges: new Error("acc_reconciliation_changes missing"),
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["noLongerAgree"]);
    expect(report.noLongerAgree).toEqual([]);
    expect(report.unreconciled[0]).toMatchObject({ sinceCount: 3 });
  });

  it("tags only the transfer check when the transfer legs cannot be read", async () => {
    const sb = fakeClient({ bankAccounts: [BANK], transferRows: new Error("acc_transfer_legs missing") });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["transferOneSide"]);
    expect(report.transferOneSide).toEqual([]);
  });

  it("keeps the since figures off, and tags nothing, when only the standing cannot be read", async () => {
    const sb = fakeClient({
      bankAccounts: [BANK],
      ledgerBalances: [LEDGER],
      reconciliationChanges: [CHANGE],
      bankStanding: new Error("acc_bank_standing missing"),
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual([]);
    expect(report.noLongerAgree).toHaveLength(1);
    expect(report.unreconciled[0].sinceCount).toBeNull();
    expect(report.unreconciled[0].sinceNetMinor).toBeNull();
  });

  it("finds a transfer cleared on one side from the transfer legs, ranking the third account first", async () => {
    const leg = (over: Row): Row => ({
      row_key: "x",
      row_kind: "leg",
      entry_id: "t-1",
      entry_number: "JE-900050",
      entry_date: "2026-05-04",
      journal_line_id: null,
      signed_minor: null,
      ticked_reconciliation_id: null,
      ticked_statement_date: null,
      covered_through: "2026-05-31",
      ...over,
    });
    const rows: Row[] = [
      leg({ row_key: "leg:1", bank_account_id: "bank-1", journal_line_id: "l-1", signed_minor: "-25000", ticked_reconciliation_id: "rec-9", ticked_statement_date: "2026-05-31" }),
      leg({ row_key: "leg:2", bank_account_id: "bank-2", journal_line_id: "l-2", signed_minor: "25000" }),
      leg({ row_key: "candidate:l-2:ledger_line:c", row_kind: "candidate", bank_account_id: "bank-2", journal_line_id: "l-2", signed_minor: "25000", candidate_source: "ledger_line", candidate_id: "c", candidate_bank_account_id: "bank-3", candidate_date: "2026-05-04", candidate_entry_number: "JE-900051" }),
    ];
    const banks = [
      BANK,
      { ...BANK, id: "bank-2", account_id: "gl-2", acc_account: { name: "Example Savings" } },
      { ...BANK, id: "bank-3", account_id: "gl-3", acc_account: { name: "Example Reserve" } },
    ];
    const sb = fakeClient({ bankAccounts: banks, transferRows: rows });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual([]);
    expect(report.transferOneSide).toHaveLength(1);
    expect(report.transferOneSide[0]).toMatchObject({
      entryNumber: "JE-900050",
      amountMinor: 25000,
      clearedAccountName: "Operating Checking",
      clearedStatementDate: "2026-05-31",
      openAccountName: "Example Savings",
      destinationName: "Example Reserve",
      candidateCount: 1,
    });
    expect(report.questionsRaised).toBeGreaterThanOrEqual(1);
  });
});

describe("getExceptionReport: the statements imported out of balance read", () => {
  const OVERRIDE = (over: Row = {}): Row => ({
    batch_id: "batch-1",
    bank_account_id: "bank-1",
    filename: "example-june.csv",
    imported_at: "2026-09-10T02:30:00Z",
    overridden_by: "user-1",
    override_reason: "Bank confirmed the printed total is wrong",
    out_by_minor: "1250",
    statement_opening_minor: "100000",
    statement_closing_minor: "150000",
    first_line_date: "2026-09-01",
    last_line_date: "2026-09-30",
    settled_by_reconciliation_id: null,
    settled_through: null,
    ...over,
  });
  const ACTORS = [{ id: "user-1", email: "dana@example.test", full_name: "Dana Example" }];
  const SETTINGS = [{ time_zone: "America/Los_Angeles" }];

  it("lists an open override with its name and the company's clock, bigint strings read as numbers", async () => {
    const sb = fakeClient({ bankAccounts: [BANK], statementOverrides: [OVERRIDE()], actors: ACTORS, companySettings: SETTINGS });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual([]);
    expect(report.statementOverride).toEqual([
      expect.objectContaining({
        accountName: "Operating Checking",
        byName: "Dana Example",
        outByMinor: 1250,
        importedDay: "2026-09-09",
        importedTime: "7:30 PM",
      }),
    ]);
  });

  it("leaves a settled override out", async () => {
    const settled = OVERRIDE({ settled_by_reconciliation_id: "rec-1", settled_through: "2026-09-30" });
    const sb = fakeClient({ bankAccounts: [BANK], statementOverrides: [settled], actors: ACTORS, companySettings: SETTINGS });
    expect((await getExceptionReport(sb, FROM, TO, TODAY)).statementOverride).toEqual([]);
  });

  it("tags only this check when the overrides cannot be read", async () => {
    const sb = fakeClient({ statementOverrides: new Error("permission denied") });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["statementOverride"]);
  });

  it("names a person the directory cannot name, rather than dropping the override", async () => {
    const sb = fakeClient({ bankAccounts: [BANK], statementOverrides: [OVERRIDE()], actors: new Error("down"), companySettings: SETTINGS });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.statementOverride[0].byName).toBe("an unknown user");
  });
});

describe("getExceptionReport: the four 3.0.46 checks' reads", () => {
  const SAVINGS = { ...BANK, id: "bank-2", account_id: "gl-2", acc_account: { name: "Example Savings" } };
  const CHART = [
    { id: "gl-1", account_type: "bank", is_clearing: false, is_contra: false },
    { id: "gl-2", account_type: "bank", is_clearing: false, is_contra: false },
    { id: "gl-loan", account_type: "long_term_liability", is_clearing: false, is_contra: false },
  ];
  const LINES = [
    { id: "t-out", bank_account_id: "bank-1", txn_date: "2026-05-04", description: "ACH transfer Confirmation# q7m2k9z4w", amount_minor: "-325000", status: "matched" },
    { id: "t-in", bank_account_id: "bank-2", txn_date: "2026-05-05", description: "P2P q7m2k9z4w", amount_minor: "325000", status: "matched" },
  ];
  const POSTED = (line: string, entry: string) => ({
    bank_transaction_id: line,
    journal_entry_id: entry,
    entry_number: `JE-${entry}`,
    account_id: "gl-loan",
    account_code: "2600",
    account_name: "Example Shareholder Loan",
    source_type: "bank",
    own_entry: true,
  });

  it("finds a transfer booked through a loan on both sides, from the lines and where they were booked", async () => {
    const sb = fakeClient({
      accounts: CHART,
      bankAccounts: [BANK, SAVINGS],
      bankLines: LINES,
      linePostings: [POSTED("t-out", "e-1"), POSTED("t-in", "e-2")],
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual([]);
    expect(report.transferThrough).toHaveLength(1);
    expect(report.transferThrough[0]).toMatchObject({
      outLabel: "2600 Example Shareholder Loan",
      inLabel: "2600 Example Shareholder Loan",
      totalMinor: 325_000,
    });
    expect(report.transferThrough[0].rows[0]).toMatchObject({
      sharedReference: "Q7M2K9Z4W",
      out: { accountName: "Operating Checking", booking: { kind: "through", entryNumber: "JE-e-1" } },
      in: { accountName: "Example Savings", booking: { kind: "through", entryNumber: "JE-e-2" } },
    });
    expect(report.questionsRaised).toBe(1);
  });

  it("does not ask where lines were booked when no two lines pair", async () => {
    const calls: string[] = [];
    const sb = fakeClient({ accounts: CHART, bankAccounts: [BANK, SAVINGS], bankLines: [LINES[0]] }, calls);
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.transferThrough).toEqual([]);
    expect(calls).not.toContain("rpc:acc_bank_transaction_postings");
  });

  it("tags only the transfer check when where the lines were booked cannot be read", async () => {
    const sb = fakeClient({ accounts: CHART, bankAccounts: [BANK, SAVINGS], bankLines: LINES, linePostings: new Error("postings unreachable") });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["transferThrough"]);
    expect(report.transferThrough).toEqual([]);
  });

  it("tags only the duplicate-names check when the vendors cannot be read", async () => {
    const sb = fakeClient({
      customers: [
        { id: "c1", name: "Example Supply, Inc.", is_active: true },
        { id: "c2", name: "EXAMPLE SUPPLY", is_active: false },
      ],
      vendors: new Error("acc_vendor unreachable"),
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["duplicateNames"]);
    expect(report.duplicateNames).toEqual([]);
  });

  it("finds customers entered twice", async () => {
    const sb = fakeClient({
      customers: [
        { id: "c1", name: "Example Supply, Inc.", is_active: true },
        { id: "c2", name: "EXAMPLE SUPPLY", is_active: false },
      ],
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.duplicateNames).toEqual([
      {
        kind: "customer",
        key: "example supply",
        parties: [
          { id: "c1", name: "Example Supply, Inc.", isActive: true },
          { id: "c2", name: "EXAMPLE SUPPLY", isActive: false },
        ],
      },
    ]);
  });

  const BILL = (id: string, total: number) => ({
    id,
    bill_number: `BILL-${id}`,
    bill_date: "2026-04-10",
    total_minor: total,
    status: "open",
    journal_entry_id: `je-${id}`,
    acc_vendor: { name: "Example Supply" },
  });

  it("lists a bill from the threshold with nothing attached, and not one with a document", async () => {
    const sb = fakeClient({
      bills: [BILL("b1", 400_000), BILL("b2", 900_000)],
      expenses: [],
      attachments: [{ entity_type: "bill", entity_id: "b2" }],
    });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual([]);
    expect(report.noAttachment.map((r) => [r.kind, r.id, r.number, r.partyName, r.journalEntryId])).toEqual([
      ["bill", "b1", "BILL-b1", "Example Supply", "je-b1"],
    ]);
  });

  it("starts the attachment check from the threshold the reader chose", async () => {
    const sb = fakeClient({ bills: [BILL("b1", 400_000)] });
    const report = await getExceptionReport(sb, FROM, TO, TODAY, { thresholds: { noAttachment: 10_000 } });
    expect(report.noAttachment).toEqual([]);
    expect(report.thresholds.noAttachmentMinor).toBe(1_000_000);
    expect(report.thresholds.roundJournalMinor).toBe(500_000);
  });

  it("says why the attachment check cannot run for a role that cannot see documents, and reads none", async () => {
    const calls: string[] = [];
    const sb = fakeClient({ bills: [BILL("b1", 400_000)], canReadDocuments: false }, calls);
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["noAttachment"]);
    expect(report.unavailableReasons).toEqual({ noAttachment: NO_DOCUMENTS_PERMISSION });
    expect(report.noAttachment).toEqual([]);
    expect(calls).not.toContain("acc_bill");
    expect(calls).not.toContain("acc_document_attachment");
  });

  it("tags only the attachment check when the attachments cannot be read", async () => {
    const sb = fakeClient({ bills: [BILL("b1", 400_000)], attachments: new Error("attachments unreachable") });
    const report = await getExceptionReport(sb, FROM, TO, TODAY);
    expect(report.unavailable).toEqual(["noAttachment"]);
    expect(report.unavailableReasons).toEqual({});
    expect(report.noAttachment).toEqual([]);
  });

  it("runs only the checks named, reading only their data (3.0.47)", async () => {
    const calls: string[] = [];
    const sb = fakeClient({ accounts: CHART, bankAccounts: [BANK, SAVINGS], bankLines: LINES, linePostings: [POSTED("t-out", "e-1"), POSTED("t-in", "e-2")] }, calls);
    const report = await getExceptionReport(sb, FROM, TO, TODAY, { reviewChecks: ["transferThrough"] });
    expect(report.transferThrough).toHaveLength(1);
    expect([...report.unavailable].sort()).toEqual(["duplicateNames", "noAttachment", "roundJournal"]);
    for (const table of ["acc_customer", "acc_vendor", "acc_bill", "acc_expense", "acc_document_attachment"]) {
      expect(calls).not.toContain(table);
    }
    expect(calls).not.toContain("rpc:acc_has_permission");
  });

  it("leaves the four out when asked, reading none of their data", async () => {
    const calls: string[] = [];
    const sb = fakeClient({}, calls);
    const report = await getExceptionReport(sb, FROM, TO, TODAY, { reviewChecks: false });
    expect([...report.unavailable].sort()).toEqual(["duplicateNames", "noAttachment", "roundJournal", "transferThrough"]);
    for (const table of ["acc_bank_transaction", "acc_customer", "acc_vendor", "acc_bill", "acc_expense", "acc_currency"]) {
      expect(calls).not.toContain(table);
    }
  });
});
