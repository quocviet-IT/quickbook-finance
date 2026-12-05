import { z } from "@/lib/zod";
import { activeSchema } from "@/lib/db/company";
import { createSupabaseServerClient } from "@/lib/db/server";
import { issueTitle, packReportKeys, sameReports } from "@/lib/domain/month-end-pack";
import { hasPermission } from "@/lib/services/access";
import { buildMonthEndPack, MonthEndPackError } from "@/lib/services/month-end-pack";
import { getNamedPack, keepIssuedPack, type KeptPack } from "@/lib/services/month-end-pack-issues";

/**
 * Issue a month-end pack (3.0.48): read the month's chosen reports in this one
 * request and answer with the PDF. A route rather than a server action because
 * the answer is a file, and a large company's pack can take more than a page
 * request's time.
 *
 * From 3.0.49 every pack issued is also kept: the PDF in Saved Reports and a
 * row saying which month, which reports and how the ties stood (migration
 * 0204). Keeping writes only that; the books are only read. Issuing needs
 * Manage supporting documents, the permission that keeps a company's reports.
 * A pack that could not be kept is still answered, with the reason.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

const bodySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  reports: z.array(z.string()).min(1).max(20),
  /** The named pack the reports were chosen from, when they are still exactly its reports. */
  packId: z.string().uuid().nullable().optional(),
});

export async function POST(request: Request) {
  const sb = await createSupabaseServerClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to issue a month-end pack." }, { status: 401 });
  if (!(await hasPermission(sb, "documents.manage"))) {
    return Response.json({ error: "Issuing a month-end pack needs the Manage supporting documents permission." }, { status: 403 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json({ error: "Send the month and the reports as JSON." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return Response.json({ error: "Choose a month and at least one report." }, { status: 400 });
  const reports = packReportKeys(parsed.data.reports);
  if (reports.length === 0) return Response.json({ error: "Choose at least one report the pack can hold." }, { status: 400 });

  try {
    // The pack's name is the database's, and it names the issue only when the
    // reports are still exactly the pack's: a pack changed before issuing is
    // a choice of its own.
    const named = parsed.data.packId ? await getNamedPack(sb, parsed.data.packId) : null;
    const fromPack = named && sameReports(named.reports, reports) ? named : null;
    const pack = await buildMonthEndPack(sb, {
      monthKey: parsed.data.month,
      reports,
      issuedBy: user.email ?? "a OneBook user",
      issuedAt: new Date().toISOString(),
    });
    const checks = pack.checks.map((c) => ({ label: c.label, ties: c.ties, differenceMinor: c.differenceMinor }));
    const missing = pack.sections.filter((s) => !s.read).map((s) => s.title);
    let kept: KeptPack;
    try {
      kept = await keepIssuedPack(sb, await activeSchema(), {
        bytes: pack.pdf.bytes,
        title: issueTitle(pack.month.label, fromPack?.name ?? null),
        fileName: `${pack.fileName}.pdf`,
        periodStart: pack.month.from,
        periodEnd: pack.month.to,
        packId: fromPack?.id ?? null,
        reports,
        pageCount: pack.pdf.pageCount,
        checks,
        missing,
      });
    } catch (cause) {
      kept = { kept: false, reason: cause instanceof Error ? cause.message : "it could not be kept" };
    }
    // A Blob, which every runtime takes as a body; a bare Uint8Array is not one by its type.
    return new Response(new Blob([pack.pdf.bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }), {
      status: 200,
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${pack.fileName}.pdf"`,
        "cache-control": "no-store",
        "x-pack-pages": String(pack.pdf.pageCount),
        "x-pack-checks": encodeURIComponent(JSON.stringify(checks)),
        "x-pack-missing": encodeURIComponent(JSON.stringify(missing)),
        "x-pack-kept": encodeURIComponent(JSON.stringify(kept)),
      },
    });
  } catch (cause) {
    const message = cause instanceof MonthEndPackError || cause instanceof Error ? cause.message : "The pack could not be built.";
    return Response.json({ error: message }, { status: cause instanceof MonthEndPackError ? 400 : 500 });
  }
}
