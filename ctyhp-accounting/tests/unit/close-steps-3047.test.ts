import { describe, expect, it } from "vitest";
import { daysPastEnd, transfersBookedStep } from "@/lib/domain/accounting-dashboard/close-checklist";

/**
 * 3.0.47: the close checklist asks the Exception Report's transfer question of
 * the month being closed, and the close says how long ago that month ended.
 */
describe("transfersBookedStep", () => {
  const PERIOD = { periodStart: "2026-09-01", periodEnd: "2026-09-30" };

  it("is complete when no transfer between the company's own accounts was booked through income, an expense or a loan", () => {
    expect(transfersBookedStep({ ...PERIOD, transfers: { count: 0, amountMinor: 0 } })).toMatchObject({
      key: "transfers-booked",
      title: "Transfers are booked as transfers",
      status: "complete",
      blocksClose: false,
      href: "/reports/exceptions",
      evidence: "No transfer between your own bank accounts in the period was booked to income, an expense, a loan or equity.",
    });
  });

  it("is outstanding with how many and how much when some were", () => {
    expect(transfersBookedStep({ ...PERIOD, transfers: { count: 2, amountMinor: 1_650_000 } })).toMatchObject({
      status: "outstanding",
      evidence:
        "2 transfers between your own bank accounts, $16,500.00 in all, were booked to income, an expense, a loan or equity. The Exception Report lists them.",
    });
    expect(transfersBookedStep({ ...PERIOD, transfers: { count: 1, amountMinor: 3_150_000 } }).evidence).toContain("1 transfer between your own bank accounts, $31,500.00 in all, was booked");
  });

  it("is unavailable, never complete, when the check could not run", () => {
    expect(transfersBookedStep({ ...PERIOD, transfers: null })).toMatchObject({
      status: "unavailable",
      evidence: "The transfer check could not be run for this period.",
    });
  });
});

describe("daysPastEnd", () => {
  it("counts whole days after the period's last day, and nothing before or on it", () => {
    expect(daysPastEnd("2026-01-31", "2026-12-05")).toBe(308);
    expect(daysPastEnd("2026-11-30", "2026-12-01")).toBe(1);
    expect(daysPastEnd("2026-11-30", "2026-11-30")).toBeNull();
    expect(daysPastEnd("2026-12-31", "2026-12-05")).toBeNull();
  });
});
