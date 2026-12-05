"use server";
import { z } from "@/lib/zod";
import { createSupabaseServerClient } from "@/lib/db/server";
import { companyClock } from "@/lib/services/report-context";
import { ExceptionsError, getExceptionReport } from "@/lib/services/exceptions";
import type { ExceptionReport, ReviewThresholdUnits } from "@/lib/domain/exceptions";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

function messageFrom(e: unknown): string {
  return e instanceof ExceptionsError || e instanceof Error
    ? e.message
    : "An unexpected error occurred";
}

/** A threshold is whole units of the base currency, from zero to a billion. */
const threshold = z.number().finite().min(0).max(1_000_000_000);
const thresholdsSchema = z.object({ roundJournal: threshold, noAttachment: threshold }).partial().strict();

/**
 * The only verb this screen has. It reads and returns; there is nothing here
 * that changes a figure, and nothing should ever be added that does.
 *
 * `thresholds` are the sizes the reader chose for the round-figure and
 * attachment checks (3.0.46), in whole units; left out, the defaults.
 */
export async function exceptionReportAction(
  from: string,
  to: string,
  thresholds?: Partial<ReviewThresholdUnits>,
): Promise<ActionResult<ExceptionReport>> {
  const parsed = thresholdsSchema.safeParse(thresholds ?? {});
  if (!parsed.success) return { ok: false, error: "Each threshold must be an amount of zero or more." };
  try {
    const sb = await createSupabaseServerClient();
    const { today } = await companyClock(sb);
    return { ok: true, data: await getExceptionReport(sb, from, to, today, { thresholds: parsed.data }) };
  } catch (e) {
    return { ok: false, error: messageFrom(e) };
  }
}
