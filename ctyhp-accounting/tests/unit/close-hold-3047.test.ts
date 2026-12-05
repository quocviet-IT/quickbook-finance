import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLOSE_OVERRIDE_MIN,
  closeHoldMessage,
  reasonWithOverride,
  stepsHoldingTheClose,
  type RecordedCloseStep,
} from "@/lib/domain/close-record";

/**
 * 3.0.47: a month is not closed while a step of its checklist is outstanding,
 * unless the person closing it says why. The steps that already block a close
 * through the database's variance gate (the trial balance and the control
 * accounts) keep that gate and its written explanation; this rule covers the
 * rest, which until now only advised.
 */

function step(key: string, title: string, status: RecordedCloseStep["status"], blocksClose = false): RecordedCloseStep {
  return { key, title, status, evidence: "", blocksClose };
}

const CHECKLIST: RecordedCloseStep[] = [
  step("trial-balance", "Debits equal credits", "outstanding", true),
  step("depreciation-posted", "Depreciation is posted to the period end", "outstanding"),
  step("bank-reconciled", "The bank is reconciled through the period end", "outstanding"),
  step("drafts-posted", "Nothing is left in draft", "complete"),
  step("recurring-posted", "Recurring entries are posted", "not-applicable"),
  step("no-duplicates", "No entry is recorded twice", "unavailable"),
];

describe("stepsHoldingTheClose", () => {
  it("holds a close on outstanding steps the variance gate does not already govern", () => {
    expect(stepsHoldingTheClose(CHECKLIST).map((s) => s.key)).toEqual(["depreciation-posted", "bank-reconciled"]);
  });

  it("does not hold a close on a step that could not be checked, does not apply, or is done", () => {
    expect(stepsHoldingTheClose(CHECKLIST.slice(3))).toEqual([]);
  });
});

describe("the reason kept with a close over outstanding steps", () => {
  it("names each step and keeps the reason given for going ahead", () => {
    expect(reasonWithOverride("September books reviewed", stepsHoldingTheClose(CHECKLIST), "  Depreciation is booked yearly by the CPA  ")).toBe(
      "September books reviewed — closed with 2 steps outstanding (Depreciation is posted to the period end; The bank is reconciled through the period end): Depreciation is booked yearly by the CPA",
    );
  });

  it("says what holds the close and what lets it through", () => {
    expect(closeHoldMessage(stepsHoldingTheClose(CHECKLIST))).toBe(
      "2 steps are not done: Depreciation is posted to the period end; The bank is reconciled through the period end. Close anyway only with a reason, which is kept with the close.",
    );
    expect(closeHoldMessage([CHECKLIST[1]])).toBe(
      "1 step is not done: Depreciation is posted to the period end. Close anyway only with a reason, which is kept with the close.",
    );
    expect(CLOSE_OVERRIDE_MIN).toBe(10);
  });
});

/* ------------------------------------------------------------ the service */

const rpc = vi.fn();
const closePeriod = vi.fn();
const readiness = { steps: [] as unknown[] };

vi.mock("@/lib/services/accounting-dashboard/context", () => ({
  getAccountingContext: async () => ({ periods: [{ id: "p-9", label: "2026-09", periodStart: "2026-09-01", periodEnd: "2026-09-30", status: "open" }] }),
}));
vi.mock("@/lib/services/accounting-dashboard/close-readiness", () => ({
  getCloseReadiness: async () => readiness,
}));
vi.mock("@/lib/services/periods", async () => {
  class PeriodsError extends Error {}
  return { PeriodsError, closePeriod: (...a: unknown[]) => closePeriod(...a) };
});

const { closePeriodWithChecklist, heldStepsFor, CloseHeldError } = await import("@/lib/services/accounting-dashboard/close-record");

function closeStep(key: string, title: string, status: string, blocksClose = false) {
  return { key, title, status, evidence: "", blocksClose, passCondition: "", href: "/", workKey: null };
}

describe("closePeriodWithChecklist (3.0.47)", () => {
  const sb = { rpc: (...a: unknown[]) => rpc(...a) } as never;

  beforeEach(() => {
    rpc.mockReset().mockResolvedValue({ data: "event-1", error: null });
    closePeriod.mockReset();
    readiness.steps = [
      closeStep("trial-balance", "Debits equal credits", "complete", true),
      closeStep("depreciation-posted", "Depreciation is posted to the period end", "outstanding"),
    ];
  });

  it("refuses to close while a step is outstanding and no reason to go ahead is given, closing nothing", async () => {
    await expect(closePeriodWithChecklist(sb, "p-9", "Month reviewed", null)).rejects.toBeInstanceOf(CloseHeldError);
    await expect(closePeriodWithChecklist(sb, "p-9", "Month reviewed", null, "too short")).rejects.toThrow(
      "1 step is not done: Depreciation is posted to the period end.",
    );
    expect(rpc).not.toHaveBeenCalled();
    expect(closePeriod).not.toHaveBeenCalled();
  });

  it("closes over outstanding steps with a reason, keeping it in the close's reason and the checklist as it stood", async () => {
    await closePeriodWithChecklist(sb, "p-9", "Month reviewed", null, "The CPA books depreciation at year end");
    expect(rpc).toHaveBeenCalledTimes(1);
    const [name, args] = rpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(name).toBe("acc_close_period_with_checklist");
    expect(args.p_reason).toBe(
      "Month reviewed — closed with 1 step outstanding (Depreciation is posted to the period end): The CPA books depreciation at year end",
    );
    expect((args.p_checklist as { key: string; status: string }[]).map((s) => [s.key, s.status])).toEqual([
      ["trial-balance", "complete"],
      ["depreciation-posted", "outstanding"],
    ]);
  });

  it("closes as before, with the reason alone, when every step is done", async () => {
    readiness.steps = [closeStep("depreciation-posted", "Depreciation is posted to the period end", "complete")];
    await closePeriodWithChecklist(sb, "p-9", "Month reviewed", null);
    expect((rpc.mock.calls[0] as [string, Record<string, unknown>])[1].p_reason).toBe("Month reviewed");
  });

  it("lets the database's variance gate speak for the trial balance and control accounts", async () => {
    readiness.steps = [closeStep("trial-balance", "Debits equal credits", "outstanding", true)];
    await closePeriodWithChecklist(sb, "p-9", "Month reviewed", "A rounding difference from the import");
    expect((rpc.mock.calls[0] as [string, Record<string, unknown>])[1]).toMatchObject({
      p_reason: "Month reviewed",
      p_variance_note: "A rounding difference from the import",
    });
  });

  it("names the steps that would hold a close, for the screens to ask before they try", async () => {
    expect((await heldStepsFor(sb, "p-9")).map((s) => s.title)).toEqual(["Depreciation is posted to the period end"]);
  });
});
