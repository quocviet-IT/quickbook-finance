import { createSupabaseServerClient } from "@/lib/db/server";
import PageHeader from "@/components/PageHeader";
import ReportEntityBadge from "@/components/reports/ReportEntityBadge";
import { defaultPackMonth, type NamedPack } from "@/lib/domain/month-end-pack";
import { pageMetadata } from "@/lib/domain/page-title";
import { hasPermission } from "@/lib/services/access";
import {
  firstPostedEntryDate,
  listIssuedPacks,
  listNamedPacks,
  type IssuedPackRow,
} from "@/lib/services/month-end-pack-issues";
import { reportPageContext } from "@/lib/services/report-context";
import MonthEndPackClient from "./MonthEndPackClient";

export const metadata = pageMetadata("/reports/month-end-pack");

export const dynamic = "force-dynamic";

function failure(cause: unknown): string {
  return cause instanceof Error && cause.message ? cause.message : "It could not be read.";
}

/**
 * Reports › Month-end pack (3.0.48): choose the month and the reports, and
 * the server issues them as one PDF. The month starts on the one being closed.
 * From 3.0.49 a set of reports can be named, and every pack issued is listed
 * here and kept in Saved Reports.
 */
export default async function MonthEndPackPage() {
  const sb = await createSupabaseServerClient();
  const [ctx, periods, firstEntry, canIssue, canRead] = await Promise.all([
    reportPageContext(sb),
    sb.from("acc_accounting_period").select("period_start,period_end,status").order("period_start"),
    firstPostedEntryDate(sb),
    hasPermission(sb, "documents.manage").catch(() => false),
    hasPermission(sb, "documents.read").catch(() => false),
  ]);
  if (periods.error) throw new Error(`The accounting periods could not be read: ${periods.error.message}`);
  const rows = ((periods.data ?? []) as { period_start: string; period_end: string; status: string }[]).map((p) => ({
    periodStart: String(p.period_start).slice(0, 10),
    periodEnd: String(p.period_end).slice(0, 10),
    status: p.status,
  }));

  // Each list stands alone: one that cannot be read says so in its own place.
  let packs: NamedPack[] = [];
  let packsError: string | null = null;
  let issued: { rows: IssuedPackRow[]; total: number } = { rows: [], total: 0 };
  let issuedError: string | null = null;
  if (canRead) {
    const [packsRead, issuedRead] = await Promise.allSettled([listNamedPacks(sb), listIssuedPacks(sb)]);
    if (packsRead.status === "fulfilled") packs = packsRead.value;
    else packsError = failure(packsRead.reason);
    if (issuedRead.status === "fulfilled") issued = issuedRead.value;
    else issuedError = failure(issuedRead.reason);
  }

  return (
    <div>
      <PageHeader
        meta={<ReportEntityBadge companyName={ctx.companyName} isSample={ctx.isSample} />}
        title="Month-end pack"
        description="The month's reports as one PDF: a cover that says how they tie, a contents page, and the month and basis on every page. Every pack issued is kept in Saved Reports."
      />
      <MonthEndPackClient
        initialMonth={defaultPackMonth(rows, ctx.today, firstEntry)}
        today={ctx.today}
        canIssue={canIssue}
        canRead={canRead}
        packs={packs}
        packsError={packsError}
        issued={issued.rows}
        issuedTotal={issued.total}
        issuedError={issuedError}
      />
    </div>
  );
}
