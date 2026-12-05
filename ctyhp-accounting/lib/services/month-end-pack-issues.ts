import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSavedReportStorageClient } from "@/lib/db/storage-admin";
import { ISSUED_PACKS_SHOWN, packReportKeys, type IssuedCheck, type NamedPack, type PackReportKey } from "@/lib/domain/month-end-pack";
import { SAVED_REPORT_BUCKET, SAVED_REPORT_MAX_BYTES, savedReportStoragePath } from "@/lib/domain/saved-reports";
import { actorNames } from "@/lib/services/review-reports";
import { removeUnkeptUpload } from "@/lib/services/statement-files";

/**
 * Named packs and issued packs (3.0.49, migration 0204).
 *
 * A named pack is a set of reports with a name. An issued pack is a PDF the
 * month-end pack built, kept in Saved Reports with a row beside it saying
 * which month, which reports, how the ties stood and who issued it. Every
 * write goes through a function that checks documents.manage; every read is
 * the session's, under documents.read.
 */
export class MonthEndPackIssueError extends Error {}

export async function listNamedPacks(sb: SupabaseClient): Promise<NamedPack[]> {
  const { data, error } = await sb.from("acc_month_end_pack").select("id,name,reports").eq("status", "active").order("name");
  if (error) throw new MonthEndPackIssueError(error.message);
  return ((data ?? []) as { id: string; name: string; reports: string[] }[]).map((row) => ({
    id: row.id,
    name: row.name,
    reports: packReportKeys(row.reports ?? []),
  }));
}

/** One live named pack, or null when it is not here (archived, or never was). */
export async function getNamedPack(sb: SupabaseClient, id: string): Promise<NamedPack | null> {
  const { data, error } = await sb.from("acc_month_end_pack").select("id,name,reports").eq("id", id).eq("status", "active").maybeSingle();
  if (error) throw new MonthEndPackIssueError(error.message);
  if (!data) return null;
  const row = data as { id: string; name: string; reports: string[] };
  return { id: row.id, name: row.name, reports: packReportKeys(row.reports ?? []) };
}

/** Name a set of reports, or rename one and change its reports. Returns its id. */
export async function saveNamedPack(
  sb: SupabaseClient,
  input: { id: string | null; name: string; reports: readonly PackReportKey[] },
): Promise<string> {
  const { data, error } = await sb.rpc("acc_save_month_end_pack", {
    p_id: input.id,
    p_name: input.name,
    p_reports: [...input.reports],
  });
  if (error) throw new MonthEndPackIssueError(error.message);
  return data as string;
}

export async function archiveNamedPack(sb: SupabaseClient, id: string): Promise<void> {
  const { error } = await sb.rpc("acc_archive_month_end_pack", { p_id: id });
  if (error) throw new MonthEndPackIssueError(error.message);
}

export interface KeepIssuedPackInput {
  bytes: Uint8Array;
  title: string;
  /** The name the file is downloaded under, with its extension. */
  fileName: string;
  periodStart: string;
  periodEnd: string;
  packId: string | null;
  reports: readonly PackReportKey[];
  pageCount: number;
  checks: readonly IssuedCheck[];
  missing: readonly string[];
}

export type KeptPack = { kept: true; issueId: string; savedReportId: string } | { kept: false; reason: string };

/**
 * Keep an issued pack: upload its PDF to this company's folder, then record
 * the saved report and the issue together. A pack that cannot be kept is
 * still the pack the person asked for, so this says why instead of throwing,
 * and leaves no file behind that nothing names.
 */
export async function keepIssuedPack(sb: SupabaseClient, folder: string, input: KeepIssuedPackInput): Promise<KeptPack> {
  if (input.bytes.byteLength > SAVED_REPORT_MAX_BYTES) {
    return {
      kept: false,
      reason: `At ${(input.bytes.byteLength / 1_048_576).toFixed(1)} MB this pack is larger than the 10 MB Saved Reports keeps. Issue fewer reports to keep it.`,
    };
  }
  const path = savedReportStoragePath(folder, "application/pdf", randomUUID());
  const storage = createSavedReportStorageClient().storage.from(SAVED_REPORT_BUCKET);
  const uploaded = await storage.upload(path, input.bytes, { contentType: "application/pdf", upsert: false });
  if (uploaded.error) return { kept: false, reason: `The PDF could not be stored: ${uploaded.error.message}` };

  const { data, error } = await sb.rpc("acc_issue_month_end_pack", {
    p_title: input.title,
    p_period_start: input.periodStart,
    p_period_end: input.periodEnd,
    p_file_name: input.fileName,
    p_storage_path: path,
    p_size_bytes: input.bytes.byteLength,
    p_sha256: createHash("sha256").update(input.bytes).digest("hex"),
    p_pack_id: input.packId,
    p_reports: [...input.reports],
    p_page_count: input.pageCount,
    p_checks: input.checks.map((c) => ({ label: c.label, ties: c.ties, differenceMinor: c.differenceMinor })),
    p_missing: [...input.missing],
  });
  if (error) {
    // Best effort, as for a statement file: an orphan costs storage, not correctness.
    await removeUnkeptUpload(sb, folder, path).catch((cause) =>
      console.warn("removing an unkept month-end pack upload failed:", cause instanceof Error ? cause.message : cause),
    );
    return { kept: false, reason: error.message };
  }
  const ids = data as { issue_id: string; saved_report_id: string };
  return { kept: true, issueId: ids.issue_id, savedReportId: ids.saved_report_id };
}

/** One pack issued, as the history lists it. */
export interface IssuedPackRow {
  id: string;
  savedReportId: string;
  /** "2026-10" */
  monthKey: string;
  packName: string | null;
  reports: PackReportKey[];
  pageCount: number;
  checks: IssuedCheck[];
  missing: string[];
  issuedBy: string | null;
  issuedAt: string;
  fileName: string | null;
  sizeBytes: number | null;
  /** Archived from Saved Reports since: the row stays, the file is retired. */
  archived: boolean;
}

/** The newest packs issued, and how many there are in all. */
export async function listIssuedPacks(sb: SupabaseClient): Promise<{ rows: IssuedPackRow[]; total: number }> {
  const [read, names] = await Promise.all([
    sb
      .from("acc_month_end_pack_issue")
      .select("id,saved_report_id,pack_name,period_start,reports,page_count,checks,missing,issued_by,issued_at,acc_saved_report(status,file_name,size_bytes)", {
        count: "exact",
      })
      .order("issued_at", { ascending: false })
      .range(0, ISSUED_PACKS_SHOWN - 1),
    actorNames(sb),
  ]);
  if (read.error) throw new MonthEndPackIssueError(read.error.message);
  type Raw = {
    id: string;
    saved_report_id: string;
    pack_name: string | null;
    period_start: string;
    reports: string[];
    page_count: number;
    checks: IssuedCheck[] | null;
    missing: string[] | null;
    issued_by: string | null;
    issued_at: string;
    acc_saved_report: { status: string; file_name: string; size_bytes: number } | null;
  };
  const rows = ((read.data ?? []) as unknown as Raw[]).map((row) => ({
    id: row.id,
    savedReportId: row.saved_report_id,
    monthKey: String(row.period_start).slice(0, 7),
    packName: row.pack_name,
    reports: packReportKeys(row.reports ?? []),
    pageCount: row.page_count,
    checks: Array.isArray(row.checks) ? row.checks : [],
    missing: row.missing ?? [],
    issuedBy: row.issued_by ? (names.get(row.issued_by) ?? null) : null,
    issuedAt: row.issued_at,
    fileName: row.acc_saved_report?.file_name ?? null,
    sizeBytes: row.acc_saved_report?.size_bytes ?? null,
    archived: row.acc_saved_report?.status === "archived",
  }));
  return { rows, total: read.count ?? rows.length };
}

/** The date of the books' first posted entry, or null when nothing is posted yet. */
export async function firstPostedEntryDate(sb: SupabaseClient): Promise<string | null> {
  const { data, error } = await sb
    .from("acc_journal_entry")
    .select("entry_date")
    .eq("status", "posted")
    .order("entry_date", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new MonthEndPackIssueError(error.message);
  return data ? String((data as { entry_date: string }).entry_date).slice(0, 10) : null;
}
