import { createSupabaseServerClient } from "@/lib/db/server";
import PageHeader from "@/components/PageHeader";
import ReportEntityBadge from "@/components/reports/ReportEntityBadge";
import { defaultPackMonth } from "@/lib/domain/month-end-pack";
import { pageMetadata } from "@/lib/domain/page-title";
import { hasPermission } from "@/lib/services/access";
import { reportPageContext } from "@/lib/services/report-context";
import MonthEndPackClient from "./MonthEndPackClient";

export const metadata = pageMetadata("/reports/month-end-pack");

export const dynamic = "force-dynamic";

/**
 * Reports › Month-end pack (3.0.48): choose the month and the reports, and
 * the server issues them as one PDF. The month starts on the one being closed.
 */
export default async function MonthEndPackPage() {
  const sb = await createSupabaseServerClient();
  const [ctx, periods, canIssue] = await Promise.all([
    reportPageContext(sb),
    sb.from("acc_accounting_period").select("period_start,period_end,status").order("period_start"),
    hasPermission(sb, "documents.manage").catch(() => false),
  ]);
  const rows = ((periods.data ?? []) as { period_start: string; period_end: string; status: string }[]).map((p) => ({
    periodStart: String(p.period_start).slice(0, 10),
    periodEnd: String(p.period_end).slice(0, 10),
    status: p.status,
  }));
  return (
    <div>
      <PageHeader
        meta={<ReportEntityBadge companyName={ctx.companyName} isSample={ctx.isSample} />}
        title="Month-end pack"
        description="The month's reports as one PDF: a cover that says how they tie, a contents page, and the month and basis on every page."
      />
      <MonthEndPackClient initialMonth={defaultPackMonth(rows, ctx.today)} today={ctx.today} canIssue={canIssue} />
    </div>
  );
}
