import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CLOSE_OVERRIDE_MIN,
  checklistRecord,
  closeHoldMessage,
  reasonWithOverride,
  stepsHoldingTheClose,
  type RecordedCloseStep,
} from "@/lib/domain/close-record";
import { closePeriod, PeriodsError } from "@/lib/services/periods";
import { getAccountingContext, type AccountingPeriodRow } from "./context";
import { getCloseReadiness } from "./close-readiness";

/**
 * Close a month and keep the checklist as it stood (2.84, migration 0180).
 *
 * The checklist is worked out for the period being closed, by the same reader
 * the closing screen uses, and goes to `acc_close_period_with_checklist`,
 * which closes through `acc_close_period` and keeps the list on the close's
 * event in one transaction. When the checklist cannot be worked out at all,
 * the month is still closed, as before, and keeps none: a failed read must not
 * stop a close the database would allow.
 */
/** A close refused because steps of its checklist are outstanding (3.0.47). */
export class CloseHeldError extends PeriodsError {
  constructor(public readonly held: RecordedCloseStep[]) {
    super(closeHoldMessage(held));
  }
}

/**
 * Since 3.0.47 a month is not closed while a step is outstanding, unless
 * `override` says why it may go ahead; that reason is kept with the close, in
 * its recorded reason, beside the checklist as it stood. The trial balance and
 * control accounts keep the database's own gate and `varianceNote`.
 *
 * This is the rule both closing screens go through. `acc_close_period` itself
 * does not read the checklist, which is worked out here from many reads, so a
 * caller of that function directly is held only by the variance gate.
 */
export async function closePeriodWithChecklist(
  sb: SupabaseClient,
  periodId: string,
  reason: string,
  varianceNote: string | null,
  override: string | null = null,
): Promise<{ checklistKept: boolean }> {
  const checklist = await checklistFor(sb, periodId).catch(() => null);
  if (!checklist || checklist.length === 0) {
    await closePeriod(sb, periodId, reason, varianceNote);
    return { checklistKept: false };
  }
  const held = stepsHoldingTheClose(checklist);
  const going = (override ?? "").trim();
  if (held.length > 0 && going.length < CLOSE_OVERRIDE_MIN) throw new CloseHeldError(held);
  const { error } = await sb.rpc("acc_close_period_with_checklist", {
    p_period_id: periodId,
    p_reason: held.length > 0 ? reasonWithOverride(reason, held, going) : reason,
    p_variance_note: varianceNote,
    p_checklist: checklist,
  });
  if (error) throw new PeriodsError(error.message);
  return { checklistKept: true };
}

/**
 * The steps that would hold this month's close, for a screen to ask for the
 * reason before it tries (3.0.47). Empty when the checklist cannot be read:
 * the close itself then goes ahead as before.
 */
export async function heldStepsFor(sb: SupabaseClient, periodId: string): Promise<RecordedCloseStep[]> {
  const checklist = await checklistFor(sb, periodId).catch(() => null);
  return checklist ? stepsHoldingTheClose(checklist) : [];
}

async function checklistFor(sb: SupabaseClient, periodId: string) {
  const context = await getAccountingContext(sb);
  const period = context.periods.find((p) => p.id === periodId) ?? (await readPeriod(sb, periodId));
  if (!period) return null;
  const readiness = await getCloseReadiness(sb, context, period);
  return readiness ? checklistRecord(readiness.steps) : null;
}

/** A period outside the current fiscal year, closed from Settings → Periods. */
async function readPeriod(sb: SupabaseClient, periodId: string): Promise<AccountingPeriodRow | null> {
  const { data, error } = await sb
    .from("acc_accounting_period")
    .select("id,label,period_start,period_end,status")
    .eq("id", periodId)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as { id: string; label: string; period_start: string; period_end: string; status: string };
  return { id: row.id, label: row.label, periodStart: row.period_start, periodEnd: row.period_end, status: row.status };
}
