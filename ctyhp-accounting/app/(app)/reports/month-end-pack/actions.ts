"use server";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/db/server";
import { packNameProblem, packReportKeys } from "@/lib/domain/month-end-pack";
import { hasPermission } from "@/lib/services/access";
import { archiveNamedPack, listNamedPacks, saveNamedPack } from "@/lib/services/month-end-pack-issues";

export interface PackActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

/**
 * The same permission issuing needs, and the one acc_save_month_end_pack and
 * acc_archive_month_end_pack check (migration 0204): the gate names what the
 * database enforces, no looser and no tighter.
 */
const DENIED = "Naming a month-end pack needs the Manage supporting documents permission.";

function reason(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "That could not be saved";
}

/** Name the ticked reports as a pack, or (with an id) rename a pack and change its reports. */
export async function saveNamedPackAction(input: {
  id: string | null;
  name: string;
  reports: string[];
}): Promise<PackActionResult<{ id: string }>> {
  try {
    const sb = await createSupabaseServerClient();
    if (!(await hasPermission(sb, "documents.manage"))) return { ok: false, error: DENIED };
    const reports = packReportKeys(input.reports);
    if (reports.length === 0) return { ok: false, error: "Tick at least one report for the pack." };
    const others = (await listNamedPacks(sb)).filter((pack) => pack.id !== input.id).map((pack) => pack.name);
    const problem = packNameProblem(input.name, others);
    if (problem) return { ok: false, error: problem };
    const id = await saveNamedPack(sb, { id: input.id, name: input.name.trim(), reports });
    revalidatePath("/reports/month-end-pack");
    return { ok: true, data: { id } };
  } catch (error) {
    return { ok: false, error: reason(error) };
  }
}

/** Remove a named pack. Packs already issued under it keep its name. */
export async function archiveNamedPackAction(id: string): Promise<PackActionResult> {
  try {
    const sb = await createSupabaseServerClient();
    if (!(await hasPermission(sb, "documents.manage"))) return { ok: false, error: DENIED };
    await archiveNamedPack(sb, id);
    revalidatePath("/reports/month-end-pack");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: reason(error) };
  }
}
