import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { issueTitle, packNameProblem, PACK_NAME_MAX, sameReports, tiesSummary } from "@/lib/domain/month-end-pack";
import { SAVED_REPORT_KINDS, SAVED_REPORT_SOURCE_LABEL, SAVED_REPORT_SOURCES, savedReportRegisterSchema } from "@/lib/domain/saved-reports";
import { COLUMN, fitsBox } from "@/lib/design/table-metrics";
import { ISSUED_PACKS_FIXED_WIDTHS } from "@/app/(app)/reports/month-end-pack/IssuedPacksTable";

/**
 * 3.0.49: every month-end pack issued is kept, and a set of reports can be
 * named (migration 0204).
 */

describe("naming a pack", () => {
  it("needs a name, at most 80 characters, not one another live pack has in any case", () => {
    expect(packNameProblem("  ", [])).toBe("Give the pack a name.");
    expect(packNameProblem("x".repeat(PACK_NAME_MAX + 1), [])).toBe("A pack's name is 80 characters or fewer.");
    expect(packNameProblem("x".repeat(PACK_NAME_MAX), [])).toBeNull();
    expect(packNameProblem(" board PACK ", ["Board pack"])).toBe('There is already a pack named "board PACK".');
    expect(packNameProblem("Board pack", ["Bank covenant pack"])).toBeNull();
  });

  it("reads two choices as the same pack whatever order they were ticked in, ignoring unknown keys", () => {
    expect(sameReports(["balance-sheet", "profit-and-loss"], ["profit-and-loss", "balance-sheet"])).toBe(true);
    expect(sameReports(["balance-sheet", "gone-report"], ["balance-sheet"])).toBe(true);
    expect(sameReports(["balance-sheet"], ["balance-sheet", "cash-flow"])).toBe(false);
  });

  it("keeps an issue under the pack's name and the month, or as a month-end pack", () => {
    expect(issueTitle("October 2026", "Board pack")).toBe("Board pack · October 2026");
    expect(issueTitle("October 2026", null)).toBe("Month-end pack · October 2026");
  });
});

describe("how an issued pack's ties read in the list", () => {
  const tie = (ties: boolean) => ({ label: "x", ties, differenceMinor: ties ? 0 : 100 });
  it("says all hold, how many are out, or that there was none to check", () => {
    expect(tiesSummary([tie(true), tie(true), tie(true)])).toEqual({ tone: "positive", text: "All 3 tie" });
    expect(tiesSummary([tie(true)])).toEqual({ tone: "positive", text: "Ties" });
    expect(tiesSummary([tie(true), tie(false), tie(true)])).toEqual({ tone: "warning", text: "1 of 3 out" });
    expect(tiesSummary([])).toEqual({ tone: "muted", text: "None to check" });
  });
});

describe("the issued packs table", () => {
  it("fits its card at 1280 with the pack's name at its floor", () => {
    // A card's body at 1280: 984 less 24px of padding either side.
    const sum = ISSUED_PACKS_FIXED_WIDTHS.reduce((total, px) => total + px, 0);
    expect(fitsBox(sum, COLUMN.TEXT_MIN, 984 - 48)).toBe(true);
  });
});

describe("Saved Reports' new source", () => {
  it("shows a kept pack as Month-end pack, and never offers that source to an upload", () => {
    expect(SAVED_REPORT_KINDS).toContain("month_end_pack");
    expect(SAVED_REPORT_SOURCE_LABEL.month_end_pack).toBe("Month-end pack");
    expect(SAVED_REPORT_SOURCES as readonly string[]).not.toContain("month_end_pack");
    const upload = {
      title: "Pack",
      source: "month_end_pack",
      period_start: null,
      period_end: null,
      notes: null,
      file_name: "pack.pdf",
      storage_path: "public/00000000-0000-4000-8000-000000000000.pdf",
      mime_type: "application/pdf",
      size_bytes: 10,
      sha256: "a".repeat(64),
    };
    expect(savedReportRegisterSchema.safeParse(upload).success).toBe(false);
  });
});

const sql = readFileSync(join(process.cwd(), "supabase", "migrations", "0204_month_end_pack_issues.sql"), "utf8");
/** The migration without its prose, so a comment naming a thing never reads as doing it. */
const code = sql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--[^\n]*/g, "");

describe("0204_month_end_pack_issues", () => {
  it("never posts", () => {
    expect(code).not.toMatch(/acc_post_entry/);
    expect(code).not.toMatch(/insert\s+into\s+acc_journal_(entry|line)/i);
  });

  it("widens the source check to the pack, and only issuing writes that source", () => {
    expect(code).toMatch(/check \(source in \('quickbooks', 'wave', 'bank', 'spreadsheet', 'other', 'month_end_pack'\)\)/);
    expect(code).toMatch(/if p_source = 'month_end_pack' then\s+raise exception/);
    // The register function still refuses a path outside the company's folder (0135).
    const register = code.slice(code.indexOf("function acc_register_saved_report"), code.indexOf("create table if not exists acc_month_end_pack ("));
    expect(register).toMatch(/acc_saved_report_path_is_ours\(p_storage_path\)/);
    expect(register).toMatch(/acc_has_permission\('documents\.manage'\)/);
  });

  it("gates every write on documents.manage and every read on documents.read", () => {
    for (const fn of ["acc_save_month_end_pack", "acc_archive_month_end_pack", "acc_issue_month_end_pack"]) {
      const body = code.slice(code.indexOf(`function ${fn}(`));
      expect(body.slice(0, body.indexOf("$$;")), fn).toMatch(/if not acc_has_permission\('documents\.manage'\) then/);
    }
    expect(code.match(/for select using \(acc_has_permission\('documents\.read'\)\)/g)).toHaveLength(2);
  });

  it("gives neither table an insert, update or delete policy, and deletes nothing", () => {
    expect(code).not.toMatch(/create policy[^;]*for\s+(insert|update|delete|all)/i);
    expect(code).not.toMatch(/delete\s+from\s+acc_month_end_pack/i);
  });

  it("keeps an issue's pack by name, with no foreign key to the named packs", () => {
    const table = code.slice(code.indexOf("create table if not exists acc_month_end_pack_issue"), code.indexOf("create index if not exists acc_month_end_pack_issue_listing_idx"));
    expect(table).toMatch(/pack_id\s+uuid,/);
    expect(table).not.toMatch(/references acc_month_end_pack\b/);
    expect(table).toMatch(/saved_report_id uuid not null unique references acc_saved_report \(id\)/);
  });

  it("stamps who named a pack, and audits naming and issuing", () => {
    expect(code).toMatch(/before insert or update on acc_month_end_pack\s+for each row execute function acc_stamp_actor\(\)/);
    expect(code).toMatch(/after insert or update on acc_month_end_pack\s+for each row execute function acc_audit_row_change\(\)/);
    expect(code).toMatch(/after insert on acc_month_end_pack_issue\s+for each row execute function acc_audit_row_change\('issue'\)/);
  });

  it("takes the pack's name from the database, never from the caller", () => {
    const issue = code.slice(code.indexOf("function acc_issue_month_end_pack("));
    expect(issue).toMatch(/select name into v_name from acc_month_end_pack where id = p_pack_id and status = 'active'/);
    expect(issue.slice(0, issue.indexOf(") returns jsonb"))).not.toMatch(/p_pack_name/);
  });
});

/* ------------------------------------------------------- keeping a pack */

const upload = vi.fn();
const rpc = vi.fn();
const removeUnkeptUpload = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/storage-admin", () => ({
  createSavedReportStorageClient: () => ({ storage: { from: () => ({ upload: (...a: unknown[]) => upload(...a) }) } }),
}));
vi.mock("@/lib/services/statement-files", () => ({ removeUnkeptUpload: (...a: unknown[]) => removeUnkeptUpload(...a) }));
vi.mock("@/lib/services/review-reports", () => ({ actorNames: async () => new Map() }));

const { keepIssuedPack } = await import("@/lib/services/month-end-pack-issues");

describe("keepIssuedPack", () => {
  const sb = { rpc: (...a: unknown[]) => rpc(...a) } as never;
  const input = {
    bytes: new Uint8Array([37, 80, 68, 70]),
    title: "Board pack · October 2026",
    fileName: "Example-Co-month-end-pack-2026-10.pdf",
    periodStart: "2026-10-01",
    periodEnd: "2026-10-31",
    packId: "11111111-1111-4111-8111-111111111111",
    reports: ["balance-sheet" as const],
    pageCount: 4,
    checks: [{ label: "Trial Balance debits equal credits", ties: true, differenceMinor: 0 }],
    missing: [],
  };

  beforeEach(() => {
    upload.mockReset().mockResolvedValue({ data: {}, error: null });
    rpc.mockReset().mockResolvedValue({ data: { issue_id: "i1", saved_report_id: "r1" }, error: null });
    removeUnkeptUpload.mockReset().mockResolvedValue(undefined);
  });

  it("uploads the PDF to the company's folder and records it with its hash", async () => {
    expect(await keepIssuedPack(sb, "co_example", input)).toEqual({ kept: true, issueId: "i1", savedReportId: "r1" });
    const [path, bytes, options] = upload.mock.calls[0];
    expect(path).toMatch(/^co_example\/[0-9a-f-]{36}\.pdf$/);
    expect(bytes).toBe(input.bytes);
    expect(options).toEqual({ contentType: "application/pdf", upsert: false });
    const [fn, args] = rpc.mock.calls[0];
    expect(fn).toBe("acc_issue_month_end_pack");
    expect(args).toMatchObject({
      p_title: "Board pack · October 2026",
      p_storage_path: path,
      p_size_bytes: 4,
      p_pack_id: input.packId,
      p_reports: ["balance-sheet"],
      p_page_count: 4,
      p_missing: [],
    });
    expect(args.p_sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("says why when the record is refused, and removes the file nothing names", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "That named pack is not here any more" } });
    expect(await keepIssuedPack(sb, "co_example", input)).toEqual({ kept: false, reason: "That named pack is not here any more" });
    expect(removeUnkeptUpload).toHaveBeenCalledWith(sb, "co_example", upload.mock.calls[0][0]);
  });

  it("does not try to keep a pack over the 10 MB Saved Reports holds", async () => {
    const big = { ...input, bytes: new Uint8Array(10_485_761) };
    const kept = await keepIssuedPack(sb, "co_example", big);
    expect(kept.kept).toBe(false);
    expect(kept.kept ? "" : kept.reason).toMatch(/larger than the 10 MB Saved Reports keeps/);
    expect(upload).not.toHaveBeenCalled();
  });

  it("says why when the PDF cannot be stored, and records nothing", async () => {
    upload.mockResolvedValue({ data: null, error: { message: "Bucket unavailable" } });
    expect(await keepIssuedPack(sb, "co_example", input)).toEqual({ kept: false, reason: "The PDF could not be stored: Bucket unavailable" });
    expect(rpc).not.toHaveBeenCalled();
  });
});
