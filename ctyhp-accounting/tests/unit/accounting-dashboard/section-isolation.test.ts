import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ACCOUNTING_WORK_KEY_PREFIXES } from "@/lib/domain/accounting-dashboard/queue-items";
import {
  composeAccountingDashboard,
  type AccountingDashboardSections,
} from "@/lib/services/accounting-dashboard/compose";
import { trialBalanceControl } from "@/lib/domain/accounting-dashboard/control-status";
import type { AccountingDashboardContext } from "@/lib/services/accounting-dashboard/context";
import type { DerivedQueueItem } from "@/lib/domain/accounting-dashboard/types";
import type { WorkItemState } from "@/lib/domain/accounting-dashboard/lifecycle";
import { EMPTY_WORK_POLICY } from "@/lib/domain/accounting-dashboard/policy";

const CONTEXT: AccountingDashboardContext = {
  asOf: "2026-08-20",
  currencyCode: "USD",
  currencyDecimals: 2,
  timeZone: "America/New_York",
  accountingBasis: "Accrual basis",
  fiscalYear: 2026,
  periods: [],
  currentPeriod: null,
  overduePeriods: [],
};

const QUEUE_ITEM: DerivedQueueItem = {
  key: "bill:1",
  sourceKind: "bill-due",
  sourceId: "1",
  title: "BILL-0001",
  reason: "Due today · Harbor Metals",
  severity: "high",
  ageDays: 0,
  href: "/bills",
  actionLabel: "Pay",
  confirmedAt: "2026-08-20T09:00:00Z",
  blocksClose: false,
};

function sections(overrides: Partial<AccountingDashboardSections> = {}): AccountingDashboardSections {
  return {
    context: async () => CONTEXT,
    controls: async () => [
      trialBalanceControl({ balanced: true, differenceMinor: 0, evaluatedAt: "2026-08-20T09:00:00Z" }),
    ],
    queue: async () => [QUEUE_ITEM],
    secondary: async () => ({ trend: [], sourceMix: [], recentEntries: [] }),
    workState: async () => new Map<string, WorkItemState>(),
    retire: async () => 0,
    policy: async () => EMPTY_WORK_POLICY,
    insights: async () => ({ insights: [], sleeping: [] }),
    close: async () => null,
    ...overrides,
  };
}

const sb = {} as SupabaseClient;

describe("composeAccountingDashboard section isolation", () => {
  it("reports every section fresh when every section answers", async () => {
    const out = await composeAccountingDashboard(sb, sections());
    expect(out.controls.dataState).toBe("fresh");
    expect(out.queue.dataState).toBe("fresh");
    expect(out.secondary.dataState).toBe("fresh");
  });

  it("keeps the queue and controls when the secondary analysis fails", async () => {
    // The reason this whole redesign exists: a twelve-month trend query must
    // not be able to take the accountant's work list with it.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const out = await composeAccountingDashboard(
      sb,
      sections({
        secondary: async () => {
          throw new Error("statement timeout");
        },
      }),
    );
    spy.mockRestore();

    expect(out.secondary.dataState).toBe("unavailable");
    expect(out.secondary.data).toBeNull();
    expect(out.secondary.unavailableReason).toMatch(/unaffected/i);
    expect(out.queue.dataState).toBe("fresh");
    expect(out.queue.data).toHaveLength(1);
    expect(out.controls.dataState).toBe("fresh");
  });

  it("never leaks a database message into the reason a person reads", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const out = await composeAccountingDashboard(
      sb,
      sections({
        controls: async () => {
          throw new Error('relation "acc_secret_table" does not exist');
        },
      }),
    );
    spy.mockRestore();

    expect(out.controls.unavailableReason).not.toMatch(/acc_secret_table/);
    expect(out.controls.unavailableReason).toMatch(/should be read as passing/i);
  });

  it("still shows the queue's own work when the controls cannot be evaluated", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const out = await composeAccountingDashboard(
      sb,
      sections({
        controls: async () => {
          throw new Error("ledger unavailable");
        },
      }),
    );
    spy.mockRestore();

    expect(out.controls.dataState).toBe("unavailable");
    expect(out.queue.dataState).toBe("fresh");
    expect(out.queue.data?.map((i) => i.key)).toEqual(["bill:1"]);
  });

  it("merges failing controls into the queue, ahead of ordinary work", async () => {
    const out = await composeAccountingDashboard(
      sb,
      sections({
        controls: async () => [
          trialBalanceControl({
            balanced: false,
            differenceMinor: 500,
            evaluatedAt: "2026-08-20T09:00:00Z",
          }),
        ],
      }),
    );
    expect(out.queue.data?.map((i) => i.key)).toEqual(["control:trial-balance", "bill:1"]);
  });

  it("says the queue is unavailable rather than empty when it could not be built", async () => {
    // "No work" and "we could not look" must never render the same way.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const out = await composeAccountingDashboard(
      sb,
      sections({
        queue: async () => {
          throw new Error("timeout");
        },
      }),
    );
    spy.mockRestore();

    expect(out.queue.dataState).toBe("unavailable");
    expect(out.queue.data).toBeNull();
    expect(out.queue.unavailableReason).toMatch(/not a statement that there is no work/i);
  });
  it("keeps the work when the lifecycle state cannot be read", async () => {
    // Who owns an invoice is worth knowing. It is not worth the invoice.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const out = await composeAccountingDashboard(
      sb,
      sections({
        workState: async () => {
          throw new Error("state table unavailable");
        },
      }),
    );
    spy.mockRestore();

    expect(out.queue.dataState).toBe("fresh");
    expect(out.queue.data).toHaveLength(1);
    expect(out.queue.data?.[0].lifecycle).toBe("new");
    expect(out.queue.data?.[0].ownerId).toBeNull();
  });

  it("retires the state of work that is no longer in the live set", async () => {
    // The keys handed to retire are exactly the ones the queue just produced,
    // which is what stops a dismissal outliving the exception it dismissed.
    let retiredWith: readonly string[] | null = null;
    let retiredPrefixes: readonly string[] | null = null;
    await composeAccountingDashboard(
      sb,
      sections({
        retire: async (_sb, keys, prefixes) => {
          retiredPrefixes = prefixes;
          retiredWith = keys;
          return 0;
        },
      }),
    );
    expect(retiredWith).toEqual(["bill:1"]);
    expect(retiredPrefixes).toEqual(ACCOUNTING_WORK_KEY_PREFIXES);
  });

  it("carries a person's decision onto the item the books produced", async () => {
    const out = await composeAccountingDashboard(
      sb,
      sections({
        workState: async () =>
          new Map<string, WorkItemState>([
            [
              "bill:1",
              {
                key: "bill:1",
                lifecycle: "in_progress",
                ownerId: "u1",
                ownerName: "Kim Thanh",
                dueDate: "2026-09-01",
                dismissReason: null,
                version: 3,
                updatedBy: "u1",
              },
            ],
          ]),
      }),
    );
    expect(out.queue.data?.[0]).toMatchObject({
      lifecycle: "in_progress",
      ownerName: "Kim Thanh",
      dueDate: "2026-09-01",
      stateVersion: 3,
    });
  });
  it("keeps the work when the rules cannot be worked out", async () => {
    // An explanation is worth having. It is not worth the queue.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const out = await composeAccountingDashboard(
      sb,
      sections({
        insights: async () => {
          throw new Error("rule engine unavailable");
        },
      }),
    );
    spy.mockRestore();

    expect(out.insights.dataState).toBe("unavailable");
    expect(out.queue.dataState).toBe("fresh");
    expect(out.controls.dataState).toBe("fresh");
  });
});

describe("close mode", () => {
  const READINESS = {
    period: { id: "p1", label: "July 2026", periodStart: "2026-07-01", periodEnd: "2026-07-31", status: "open" },
    steps: [],
    progress: { complete: 0, outstanding: 0, notApplicable: 0, unavailable: 0, applicable: 0, percent: null },
    gateBlockers: null,
    history: [],
    medianDaysToClose: null,
    daysPastEnd: null,
  };

  it("daily mode never asks for the close checklist", async () => {
    const close = vi.fn(async () => READINESS);
    const out = await composeAccountingDashboard(sb, sections({ close }), "daily");
    expect(close).not.toHaveBeenCalled();
    // Null means "not asked for", which is not the same as a section that
    // failed — a daily page must not carry a close section reading unavailable.
    expect(out.close).toBeNull();
    expect(out.mode).toBe("daily");
  });

  it("close mode fetches it and reports it fresh", async () => {
    const out = await composeAccountingDashboard(sb, sections({ close: async () => READINESS }), "close");
    expect(out.close?.dataState).toBe("fresh");
    expect(out.close?.data?.period.label).toBe("July 2026");
  });

  it("a close checklist that throws costs only itself", async () => {
    const out = await composeAccountingDashboard(
      sb,
      sections({
        close: async () => {
          throw new Error("period gone");
        },
      }),
      "close",
    );
    expect(out.close?.dataState).toBe("unavailable");
    expect(out.close?.data).toBeNull();
    // The work is still there. That is the whole promise of the envelope.
    expect(out.queue.dataState).toBe("fresh");
    expect(out.controls.dataState).toBe("fresh");
  });

  it("a company with no period to close says so rather than failing", async () => {
    const out = await composeAccountingDashboard(sb, sections({ close: async () => null }), "close");
    expect(out.close?.dataState).toBe("fresh");
    expect(out.close?.data).toBeNull();
  });
});

describe("close recommendation", () => {
  const overdue = {
    id: "p0",
    label: "June 2026",
    periodStart: "2026-06-01",
    periodEnd: "2026-06-30",
    status: "open",
  };

  it("an overdue period recommends closing, with no policy set at all", async () => {
    const out = await composeAccountingDashboard(
      sb,
      sections({
        context: async () => ({ ...CONTEXT, overduePeriods: [overdue] }),
      }),
    );
    expect(out.recommendation.recommended).toBe(true);
    expect(out.recommendation.reason).toContain("June 2026");
  });

  it("with nothing overdue and no window chosen, the trigger sleeps", async () => {
    const out = await composeAccountingDashboard(sb, sections());
    expect(out.recommendation.recommended).toBe(false);
    expect(out.recommendation.sleepingOn).toBe("closeWindowDays");
  });

  it("an unreadable policy leaves the recommendation asleep, not firing on a guess", async () => {
    const out = await composeAccountingDashboard(
      sb,
      sections({
        policy: async () => {
          throw new Error("policy table gone");
        },
      }),
    );
    expect(out.recommendation.recommended).toBe(false);
    expect(out.recommendation.sleepingOn).toBe("closeWindowDays");
  });
});
