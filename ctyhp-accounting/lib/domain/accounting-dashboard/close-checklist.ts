/**
 * What has to be true before a period can be closed, and whether it is.
 *
 * Design record: docs/superpowers/specs/2026-08-19-accounting-dashboard-redesign-design.md
 * Plan: docs/superpowers/plans/2026-08-21-accounting-cockpit-phase4.md
 *
 * Two rules run through everything here, and they are the reason this file is
 * pure.
 *
 * **Every step is evaluated at the period's end date, never today.** The daily
 * control strip answers "are the books safe right now"; a close checklist
 * answers "were the books safe on the thirty-first". Those come apart in both
 * directions — a correcting entry posted in April makes March tie today when it
 * did not then, and April's unpaid invoices make March look out when it was
 * fine. Reusing today's answer would be wrong roughly half the time and would
 * look right every time.
 *
 * **No step can be ticked.** There is no state to set, here or anywhere: a step
 * is complete because the ledger, the reconciliation or the approval queue says
 * so. The spec asks for that as a prohibition (Phase 4, work item 6); it is
 * enforced by there being nothing to store.
 */
import { plural, pluralWord, formatDate, formatBaseMoney } from "@/lib/format";

export type CloseStepStatus = "complete" | "outstanding" | "not-applicable" | "unavailable";

export interface CloseStep {
  key: string;
  title: string;
  status: CloseStepStatus;
  /** What being complete means, in one sentence. */
  passCondition: string;
  /** The figures this status was reached from, so the reader can check it. */
  evidence: string;
  /** True when this step failing stops `acc_close_period` closing the period. */
  blocksClose: boolean;
  href: string;
  /**
   * The work queue key this step corresponds to, when one exists — which is
   * how the person holding the blocker gets onto the same row as the blocker.
   */
  workKey: string | null;
}

export interface CloseProgress {
  complete: number;
  outstanding: number;
  notApplicable: number;
  unavailable: number;
  /** The steps this company actually has to do: complete + outstanding. */
  applicable: number;
  /** Null when nothing applies — a percentage of nothing is not zero. */
  percent: number | null;
}

/**
 * Count the steps by what they are.
 *
 * `complete + outstanding === applicable` is an invariant of this function and
 * is asserted in the tests, because the spec's acceptance criterion is exactly
 * that overall progress reconciles to the status of each included step.
 *
 * A step nobody could check counts as neither. It is not progress, and it is
 * not a failure — but a bar reading "5 of 7" while one check never ran is the
 * kind of quiet falsehood this dashboard exists to stop, so it is counted and
 * reported separately rather than folded into either side.
 */
export function closeProgress(steps: readonly CloseStep[]): CloseProgress {
  const count = (status: CloseStepStatus) => steps.filter((s) => s.status === status).length;
  const complete = count("complete");
  const outstanding = count("outstanding");
  const applicable = complete + outstanding;
  return {
    complete,
    outstanding,
    notApplicable: count("not-applicable"),
    unavailable: count("unavailable"),
    applicable,
    percent: applicable === 0 ? null : Math.round((complete / applicable) * 100),
  };
}

/**
 * The steps standing in the way, hardest first.
 *
 * Blocking before advisory, because an accountant looking for "what is stopping
 * me" should not have to read past a draft bill to reach a trial balance that
 * does not balance. That ordering is what makes the spec's ten-second criterion
 * reachable at all.
 */
export function blockingFirst(steps: readonly CloseStep[]): CloseStep[] {
  const rank = (step: CloseStep) => {
    if (step.status === "outstanding") return step.blocksClose ? 0 : 1;
    if (step.status === "unavailable") return 2;
    if (step.status === "not-applicable") return 4;
    return 3;
  };
  return [...steps].sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title));
}

// --- Step builders ---------------------------------------------------------
//
// Each one takes plain numbers and returns a step. No client, no dates read
// from a clock: given the same figures they give the same answer, which is what
// makes the rules above testable without a database.

function money(minor: number): string {
  return formatBaseMoney(Math.abs(minor));
}

export function trialBalanceStep(input: {
  periodEnd: string;
  /** Null when the ledger could not be read at all. */
  differenceMinor: number | null;
}): CloseStep {
  const base = {
    key: "trial-balance",
    title: "The trial balance balances",
    passCondition: `Posted debits equal posted credits through ${formatDate(input.periodEnd)}.`,
    blocksClose: true,
    href: `/reports?report=trial&asOf=${input.periodEnd}`,
    workKey: "control:trial-balance",
  };
  if (input.differenceMinor === null) {
    return {
      ...base,
      status: "unavailable",
      evidence: "The ledger could not be read at the period end, so nothing here is proven.",
    };
  }
  return {
    ...base,
    status: input.differenceMinor === 0 ? "complete" : "outstanding",
    evidence:
      input.differenceMinor === 0
        ? `Debits and credits agree at ${formatDate(input.periodEnd)}.`
        : `Debits and credits differ by ${money(input.differenceMinor)} at ${formatDate(input.periodEnd)}.`,
  };
}

/**
 * One step per control account, from the same figures the close gate loops
 * over.
 *
 * The applicability rule is copied from `acc_period_close_blockers`, not
 * invented: that function treats a control with no subledger as being out by
 * its whole balance. So no subledger *and* a zero control account means the
 * company does not have this thing at all — not applicable. No subledger and a
 * balance means somebody posted to the control account directly, which is a
 * blocker there and must be outstanding here, or the screen would promise a
 * close the database is going to refuse.
 */
export function controlAccountStep(input: {
  controlKey: string;
  label: string;
  hasSubledger: boolean;
  subledgerMinor: number;
  controlMinor: number;
  periodEnd: string;
}): CloseStep {
  const variance = input.hasSubledger
    ? input.subledgerMinor - input.controlMinor
    : input.controlMinor;
  const base = {
    key: `control:${input.controlKey}`,
    title: `${input.label} ties to the ledger`,
    passCondition: `The ${input.label.toLowerCase()} subledger equals its control account at ${formatDate(input.periodEnd)}.`,
    blocksClose: true,
    href: "/reports/gl-posting",
    workKey: null,
  };

  if (!input.hasSubledger && input.controlMinor === 0) {
    return {
      ...base,
      status: "not-applicable",
      evidence: `This company has no ${input.label.toLowerCase()} to tie out, and the control account is empty.`,
    };
  }

  if (variance === 0) {
    return {
      ...base,
      status: "complete",
      evidence: `Both sides read ${money(input.controlMinor)} at ${formatDate(input.periodEnd)}.`,
    };
  }

  return {
    ...base,
    status: "outstanding",
    evidence: input.hasSubledger
      ? `The subledger reads ${money(input.subledgerMinor)} and the control account ${money(input.controlMinor)} — out by ${money(variance)}.`
      : `The control account holds ${money(input.controlMinor)} with nothing behind it to tie out against.`,
  };
}

export function draftDocumentsStep(input: {
  periodStart: string;
  periodEnd: string;
  /** Null when the documents could not be counted. */
  draftCount: number | null;
}): CloseStep {
  const base = {
    key: "drafts-posted",
    title: "Everything in the period is posted",
    passCondition: `No invoice or bill dated between ${formatDate(input.periodStart)} and ${formatDate(input.periodEnd)} is still a draft.`,
    // A draft has not posted, so it cannot put the ledger out and the database
    // will not refuse the close over it. It is still a reason the period's
    // figures are not final, which is why it is on the list at all.
    blocksClose: false,
    href: "/invoices?status=draft",
    workKey: null,
  };
  if (input.draftCount === null) {
    return { ...base, status: "unavailable", evidence: "The documents could not be counted." };
  }
  return {
    ...base,
    status: input.draftCount === 0 ? "complete" : "outstanding",
    evidence:
      input.draftCount === 0
        ? "Every invoice and bill dated in this period has posted."
        : `${plural(input.draftCount, "document")} dated in this period ${pluralWord(input.draftCount, "is", "are")} still a draft, so the period's figures are not final.`,
  };
}

export function bankReconciledStep(input: {
  periodEnd: string;
  /** False when the company keeps no bank account at all. */
  hasBankAccount: boolean | null;
  lastCompletedOn: string | null;
  unmatchedCount: number | null;
}): CloseStep {
  const base = {
    key: "bank-reconciled",
    title: "The bank is reconciled through the period end",
    passCondition: `A completed reconciliation covers ${formatDate(input.periodEnd)} and no line before it is unmatched.`,
    blocksClose: false,
    href: "/banking/reconcile",
    workKey: "control:bank-reconciliation",
  };
  if (input.hasBankAccount === null || input.unmatchedCount === null) {
    return { ...base, status: "unavailable", evidence: "The banking tables did not answer." };
  }
  if (!input.hasBankAccount) {
    return {
      ...base,
      status: "not-applicable",
      evidence: "This company keeps no bank account in One Book.",
    };
  }
  const reconciled = input.lastCompletedOn !== null && input.lastCompletedOn >= input.periodEnd;
  if (reconciled && input.unmatchedCount === 0) {
    return {
      ...base,
      status: "complete",
      evidence: `Reconciled through ${formatDate(input.lastCompletedOn)}, with nothing unmatched on or before ${formatDate(input.periodEnd)}.`,
    };
  }
  const parts = [
    reconciled
      ? `Reconciled through ${formatDate(input.lastCompletedOn)}.`
      : input.lastCompletedOn === null
        ? "No completed reconciliation on record."
        : `The last reconciliation ends ${formatDate(input.lastCompletedOn)}, before the period end.`,
    input.unmatchedCount === 0
      ? "Nothing is unmatched."
      : `${plural(input.unmatchedCount, "bank line")} dated on or before ${formatDate(input.periodEnd)} ${pluralWord(input.unmatchedCount, "is", "are")} still unmatched.`,
  ];
  return { ...base, status: "outstanding", evidence: parts.join(" ") };
}

/** One credit card kept under Banking, as the close reads it (2.47). */
export interface CardCloseStanding {
  /** "2010 Chase Ink" — the ledger account's code and name. */
  label: string;
  /** The statement ending date of its latest completed reconciliation. */
  lastCompletedOn: string | null;
  /** Its bank lines dated on or before the period end still unmatched. */
  unmatchedCount: number;
}

/**
 * The credit cards' own step (2.47). Checked card by card, because a card has
 * its own statement: one card reconciled through the month says nothing about
 * another. A card is a liability, not the bank, so it never passes or fails the
 * bank's step — before 2.47 a card's reconciliation could make that step read
 * reconciled while the checking account was not.
 */
export function cardsReconciledStep(input: {
  periodEnd: string;
  /** Null when the banking tables did not answer; empty when there is no card. */
  cards: CardCloseStanding[] | null;
}): CloseStep {
  const base = {
    key: "cards-reconciled",
    title: "Credit cards are reconciled through the period end",
    passCondition: `Every credit card has a completed reconciliation covering ${formatDate(input.periodEnd)}, and no card line before it is unmatched.`,
    blocksClose: false,
    href: "/banking/reconcile",
    workKey: null,
  };
  if (input.cards === null) {
    return { ...base, status: "unavailable", evidence: "The banking tables did not answer." };
  }
  if (input.cards.length === 0) {
    return {
      ...base,
      status: "not-applicable",
      evidence: "This company keeps no credit card under Banking.",
    };
  }
  const behind = input.cards.filter(
    (c) => c.lastCompletedOn === null || c.lastCompletedOn < input.periodEnd,
  );
  const unmatched = input.cards.reduce((sum, c) => sum + c.unmatchedCount, 0);
  if (behind.length === 0 && unmatched === 0) {
    return {
      ...base,
      status: "complete",
      evidence:
        input.cards.length === 1
          ? `${input.cards[0].label} is reconciled through ${formatDate(input.cards[0].lastCompletedOn)}, with nothing unmatched on or before ${formatDate(input.periodEnd)}.`
          : `All ${input.cards.length} cards are reconciled through ${formatDate(input.periodEnd)} or later, with nothing unmatched on or before it.`,
    };
  }
  const parts: string[] = [];
  if (behind.length > 0) {
    const named = behind.map((c) =>
      c.lastCompletedOn === null
        ? `${c.label} (never reconciled)`
        : `${c.label} (last statement ends ${formatDate(c.lastCompletedOn)})`,
    );
    parts.push(`Not reconciled through ${formatDate(input.periodEnd)}: ${named.join(", ")}.`);
  } else {
    parts.push(`Every card is reconciled through ${formatDate(input.periodEnd)}.`);
  }
  parts.push(
    unmatched === 0
      ? "Nothing is unmatched."
      : `${plural(unmatched, "card line")} dated on or before ${formatDate(input.periodEnd)} ${pluralWord(unmatched, "is", "are")} still unmatched.`,
  );
  return { ...base, status: "outstanding", evidence: parts.join(" ") };
}

export function approvalsStep(input: {
  periodEnd: string;
  pendingCount: number | null;
}): CloseStep {
  const base = {
    key: "approvals-decided",
    title: "Controlled actions have been decided",
    passCondition: `Nothing requested on or before ${formatDate(input.periodEnd)} is still waiting for a decision.`,
    blocksClose: false,
    href: "/approvals",
    workKey: "control:pending-approvals",
  };
  if (input.pendingCount === null) {
    return { ...base, status: "unavailable", evidence: "The approval queue did not answer." };
  }
  return {
    ...base,
    status: input.pendingCount === 0 ? "complete" : "outstanding",
    evidence:
      input.pendingCount === 0
        ? "Nothing from this period is waiting for a decision."
        : `${plural(input.pendingCount, "action")} requested on or before ${formatDate(input.periodEnd)} ${pluralWord(input.pendingCount, "is", "are")} still waiting.`,
  };
}

// --- The rest of the approved design's month-end list (2.42) ---------------
//
// The design closes a month the way a bookkeeper does: is the bank agreed, is
// everything coded, has what was promised been posted, is anything doubled.
// These are its remaining checks. Like the five above they read the books and
// cannot be ticked, and none of them stops `acc_period_close_blockers` from
// closing, so none is marked as blocking: they say what is not final yet.

/** The holding accounts (Uncategorized Income and Expense) are empty at the period end. */
export function holdingAccountsStep(input: {
  periodEnd: string;
  /** Null when the balances could not be read. */
  holding: readonly { name: string; balanceMinor: number }[] | null;
}): CloseStep {
  const base = {
    key: "nothing-uncategorized",
    title: "Nothing is left in Uncategorized",
    passCondition: `The holding accounts for money not yet coded are empty at ${formatDate(input.periodEnd)}.`,
    blocksClose: false,
    href: "/reports/exceptions",
    workKey: null,
  };
  if (input.holding === null) {
    return { ...base, status: "unavailable", evidence: "The balances could not be read, so nothing here is proven." };
  }
  if (input.holding.length === 0) {
    return { ...base, status: "complete", evidence: `Every entry up to ${formatDate(input.periodEnd)} is on a real account.` };
  }
  return {
    ...base,
    status: "outstanding",
    evidence: `${input.holding.map((row) => `${row.name} holds ${money(row.balanceMinor)}`).join("; ")} at ${formatDate(input.periodEnd)}, money not yet coded to where it belongs.`,
  };
}

/** Every recurring schedule that fell due by the period end has run. */
export function recurringDueStep(input: {
  periodEnd: string;
  /** Active schedules; null when they could not be read. */
  activeCount: number | null;
  due: readonly { name: string }[] | null;
}): CloseStep {
  const base = {
    key: "recurring-posted",
    title: "Recurring entries due by the period end are posted",
    passCondition: `No active schedule falls due on or before ${formatDate(input.periodEnd)} without having run.`,
    blocksClose: false,
    href: "/recurring",
    workKey: null,
  };
  if (input.activeCount === null || input.due === null) {
    return { ...base, status: "unavailable", evidence: "The recurring schedules could not be read." };
  }
  if (input.activeCount === 0) {
    return { ...base, status: "not-applicable", evidence: "Nothing is set up to recur." };
  }
  if (input.due.length === 0) {
    return { ...base, status: "complete", evidence: "Nothing set to recur is waiting." };
  }
  const named = input.due.slice(0, 3).map((row) => row.name).join(", ");
  return {
    ...base,
    status: "outstanding",
    evidence: `${plural(input.due.length, "schedule")} ${pluralWord(input.due.length, "is", "are")} still due: ${named}${input.due.length > 3 ? " and more" : ""}.`,
  };
}

/** The ledger carries all the depreciation the register has worked out to the period end. */
export function depreciationStep(input: {
  periodEnd: string;
  /** Assets on the register; null when they could not be read. */
  assetCount: number | null;
  /** Assets with a depreciation period ended by the period end and not posted, and how much. */
  dueCount: number;
  dueMinor: number;
}): CloseStep {
  const base = {
    key: "depreciation-posted",
    title: "Depreciation is posted to the period end",
    passCondition: `Every depreciation period ending on or before ${formatDate(input.periodEnd)} is posted.`,
    blocksClose: false,
    href: "/fixed-assets",
    workKey: null,
  };
  if (input.assetCount === null) {
    return { ...base, status: "unavailable", evidence: "The fixed assets could not be read." };
  }
  if (input.assetCount === 0) {
    return { ...base, status: "not-applicable", evidence: "No fixed asset is on the register." };
  }
  if (input.dueCount === 0) {
    return { ...base, status: "complete", evidence: `The ledger carries everything the register has worked out to ${formatDate(input.periodEnd)}.` };
  }
  return {
    ...base,
    status: "outstanding",
    evidence: `${money(input.dueMinor)} of depreciation on ${plural(input.dueCount, "asset")}, for periods ending on or before ${formatDate(input.periodEnd)}, is not in the ledger yet.`,
  };
}

/** No reconciliation signed off for a statement ending by the period end has changed since. */
export function reconciliationsAgreeStep(input: {
  periodEnd: string;
  /** Null when the reconciliations could not be checked. */
  changed: readonly { accountName: string; statementEndingDate: string }[] | null;
}): CloseStep {
  const base = {
    key: "reconciliations-agree",
    title: "Past reconciliations still agree",
    passCondition: `Nothing ticked on a statement ending on or before ${formatDate(input.periodEnd)} has changed since it was signed off.`,
    blocksClose: false,
    href: "/reports/reconciliations",
    workKey: null,
  };
  if (input.changed === null) {
    return { ...base, status: "unavailable", evidence: "The signed-off reconciliations could not be checked." };
  }
  if (input.changed.length === 0) {
    return { ...base, status: "complete", evidence: "Nothing ticked on a finished statement has changed since." };
  }
  const named = input.changed
    .slice(0, 3)
    .map((row) => `${row.accountName} ${formatDate(row.statementEndingDate)}`)
    .join(", ");
  return {
    ...base,
    status: "outstanding",
    evidence: `${plural(input.changed.length, "signed-off statement")} ${pluralWord(input.changed.length, "has", "have")} changed since: ${named}${input.changed.length > 3 ? " and more" : ""}.`,
  };
}

/** No entry in the period is recorded twice. Two real payments can match, so this never blocks. */
export function duplicatesStep(input: {
  periodStart: string;
  periodEnd: string;
  /** Groups of matching entries; null when the entries could not be read. */
  groups: number | null;
}): CloseStep {
  const base = {
    key: "no-duplicates",
    title: "No entry is recorded twice in the period",
    passCondition: `No two entries between ${formatDate(input.periodStart)} and ${formatDate(input.periodEnd)} match in date, name, reference and every line.`,
    blocksClose: false,
    href: "/reports/exceptions",
    workKey: null,
  };
  if (input.groups === null) {
    return { ...base, status: "unavailable", evidence: "The period's entries could not be read." };
  }
  if (input.groups === 0) {
    return { ...base, status: "complete", evidence: "No two entries in the period match." };
  }
  return {
    ...base,
    status: "outstanding",
    evidence: `${plural(input.groups, "group")} of matching entries. Two real payments can match exactly, so look at them before the period is closed.`,
  };
}

/**
 * No transfer between the company's own bank accounts in the period was booked
 * to income, an expense, a loan or equity (3.0.47): the Exception Report's
 * question, asked of the month being closed. Booked that way a transfer
 * inflates sales and costs, or runs a loan up and down. Never blocks: the
 * pairing is by amount and date, and somebody has to look.
 */
export function transfersBookedStep(input: {
  periodStart: string;
  periodEnd: string;
  /** How many and how much; null when the check could not run. */
  transfers: { count: number; amountMinor: number } | null;
}): CloseStep {
  const base = {
    key: "transfers-booked",
    title: "Transfers are booked as transfers",
    passCondition: `No money moved between your own bank accounts from ${formatDate(input.periodStart)} to ${formatDate(input.periodEnd)} is booked to income, an expense, a loan or equity.`,
    blocksClose: false,
    href: "/reports/exceptions",
    workKey: null,
  };
  if (input.transfers === null) {
    return { ...base, status: "unavailable", evidence: "The transfer check could not be run for this period." };
  }
  if (input.transfers.count === 0) {
    return {
      ...base,
      status: "complete",
      evidence: "No transfer between your own bank accounts in the period was booked to income, an expense, a loan or equity.",
    };
  }
  const { count, amountMinor } = input.transfers;
  return {
    ...base,
    status: "outstanding",
    evidence: `${plural(count, "transfer")} between your own bank accounts, ${money(amountMinor)} in all, ${pluralWord(count, "was", "were")} booked to income, an expense, a loan or equity. The Exception Report lists them.`,
  };
}

/** Nothing is dated after today, which is usually a slip in the year. */
export function futureDatedStep(input: {
  today: string;
  /** Null when the entries could not be read. */
  count: number | null;
}): CloseStep {
  const base = {
    key: "no-future-dates",
    title: "No entry is dated after today",
    passCondition: `Nothing is dated after ${formatDate(input.today)}.`,
    blocksClose: false,
    href: "/reports/exceptions",
    workKey: null,
  };
  if (input.count === null) {
    return { ...base, status: "unavailable", evidence: "The entries could not be read." };
  }
  if (input.count === 0) {
    return { ...base, status: "complete", evidence: `Nothing is dated after ${formatDate(input.today)}.` };
  }
  return {
    ...base,
    status: "outstanding",
    evidence: `${plural(input.count, "entry", "entries")} ${pluralWord(input.count, "is", "are")} dated after today, usually a slip in the year.`,
  };
}

// --- When close mode is worth recommending ---------------------------------

export interface CloseRecommendation {
  recommended: boolean;
  reason: string | null;
  /** The policy field this could not consider, when one is unset. */
  sleepingOn: "closeWindowDays" | null;
}

/**
 * Whether an accountant should be in close mode.
 *
 * Two triggers, and only one of them needs a number a person had to choose.
 *
 * A period still open after the last day it covers is overdue by arithmetic —
 * no policy, no threshold, it just is. A period *approaching* its deadline is a
 * judgement: three days before month end is early for one company and late for
 * another. So that trigger waits on `closeWindowDays`, and while nobody has set
 * it the trigger says nothing and the screen names the setting it is waiting
 * on. Inventing a default here would put a banner on somebody's dashboard on a
 * schedule they never agreed to.
 */
export function closeRecommendation(input: {
  today: string;
  overdueCount: number;
  oldestOverdueLabel: string | null;
  currentPeriodEnd: string | null;
  closeWindowDays: number | null;
}): CloseRecommendation {
  if (input.overdueCount > 0) {
    return {
      recommended: true,
      reason:
        input.overdueCount === 1
          ? `${input.oldestOverdueLabel ?? "A period"} is still open after the last day it covers.`
          : `${input.overdueCount} periods are still open after the last day they cover, the oldest being ${input.oldestOverdueLabel ?? "an earlier one"}.`,
      sleepingOn: null,
    };
  }

  if (input.closeWindowDays === null) {
    return { recommended: false, reason: null, sleepingOn: "closeWindowDays" };
  }

  if (input.currentPeriodEnd !== null) {
    const daysLeft = daysBetween(input.currentPeriodEnd, input.today);
    if (daysLeft !== null && daysLeft <= input.closeWindowDays) {
      return {
        recommended: true,
        reason:
          daysLeft === 0
            ? "The current period ends today."
            : `The current period ends in ${plural(daysLeft, "day")}, inside the ${plural(input.closeWindowDays, "day")} this company set for starting a close.`,
        sleepingOn: null,
      };
    }
  }

  return { recommended: false, reason: null, sleepingOn: null };
}

const DAY_MS = 24 * 60 * 60 * 1_000;

/**
 * Whole days since a period's last day, as of `asOf`: null on or before it
 * (3.0.47). "Ended 308 days ago" is said only of a month that has ended.
 */
export function daysPastEnd(periodEnd: string, asOf: string): number | null {
  const days = daysBetween(asOf, periodEnd);
  return days !== null && days > 0 ? days : null;
}

function daysBetween(later: string, earlier: string): number | null {
  const a = Date.parse(`${later}T00:00:00.000Z`);
  const b = Date.parse(`${earlier}T00:00:00.000Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((a - b) / DAY_MS);
}

// --- How long closing has taken --------------------------------------------

export interface CloseHistoryEntry {
  periodLabel: string;
  periodEnd: string;
  closedOn: string;
  daysToClose: number;
}

/**
 * The median of what has actually happened, or null when too little has.
 *
 * A median over one month is that month, dressed up as a trend. Two is the
 * least that can honestly be called a typical figure, and even that is stated
 * as "the last N closes" rather than as a rate.
 */
export function medianDaysToClose(history: readonly CloseHistoryEntry[]): number | null {
  if (history.length < 2) return null;
  const sorted = history.map((h) => h.daysToClose).sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[middle - 1] + sorted[middle]) / 2)
    : sorted[middle];
}

export function closeHistoryEntry(input: {
  periodLabel: string;
  periodEnd: string;
  closedAt: string;
}): CloseHistoryEntry | null {
  const closedOn = input.closedAt.slice(0, 10);
  const days = daysBetween(closedOn, input.periodEnd);
  if (days === null) return null;
  return {
    periodLabel: input.periodLabel,
    periodEnd: input.periodEnd,
    closedOn,
    // A period closed before its own end date is a reopen-and-reclose or a
    // clerical oddity; reporting a negative "days to close" would read as a
    // defect in the measurement rather than in the month.
    daysToClose: Math.max(0, days),
  };
}
