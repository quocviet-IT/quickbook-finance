"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert, App, Button, Card, Typography } from "antd";
import { DownloadOutlined, ReloadOutlined } from "@ant-design/icons";
import DataTable from "@/components/ui/DataTable";
import IconActionButton from "@/components/ui/IconActionButton";
import StatusTag from "@/components/ui/StatusTag";
import { actionsColumn, flexColumn } from "@/components/ui/columns";
import { useCompanyClock } from "@/components/CompanyClock";
import { COLUMN } from "@/lib/design/table-metrics";
import { downloadSavedFile } from "@/lib/client/saved-file-download";
import { packMonth, tiesSummary } from "@/lib/domain/month-end-pack";
import { formatDateTime, plural } from "@/lib/format";
import type { IssuedPackRow } from "@/lib/services/month-end-pack-issues";

/**
 * Month, Reports, Pages, Ties, Issued, By, and the download. The pack's name
 * takes what is left, at least COLUMN.TEXT_MIN, and says there which reports
 * could not be read.
 */
export const ISSUED_PACKS_FIXED_WIDTHS = [
  /** "September 2026", the longest month, at 14px with the cell's padding. */
  124,
  /** A count under the heading "Reports". */
  80,
  /** A count under "Pages". */
  72,
  /** "None to check", the longest of the three looks, with its icon. */
  124,
  COLUMN.DATE_TIME,
  /** A person's name, cut with an ellipsis when it is long. */
  120,
  COLUMN.ACTION,
] as const;

function monthLabel(key: string): string {
  try {
    return packMonth(key, 1).label;
  } catch {
    return key;
  }
}

/**
 * Every pack issued, newest first: which month, which named pack, how the
 * ties stood on its cover, who issued it and when, and its PDF again.
 */
export default function IssuedPacksTable({
  rows,
  total,
  error,
  canRead,
  shown,
}: {
  rows: IssuedPackRow[];
  total: number;
  error: string | null;
  canRead: boolean;
  /** How many the page reads at most. */
  shown: number;
}) {
  const router = useRouter();
  const { message } = App.useApp();
  const { timeZone } = useCompanyClock();
  const [downloading, setDownloading] = useState<string | null>(null);

  async function download(row: IssuedPackRow) {
    setDownloading(row.id);
    const problem = await downloadSavedFile(row.savedReportId);
    setDownloading(null);
    if (problem) message.error(problem);
  }

  return (
    <Card title="Issued packs">
      {!canRead ? (
        <Alert type="info" showIcon title="Seeing the packs issued needs the Read supporting documents permission." />
      ) : error ? (
        <Alert
          type="error"
          showIcon
          role="alert"
          title="The packs issued could not be read"
          description={error}
          action={
            <Button size="small" icon={<ReloadOutlined />} onClick={() => router.refresh()}>
              Retry
            </Button>
          }
        />
      ) : (
        <>
          <DataTable<IssuedPackRow>
            rowKey="id"
            rows={rows}
            emptyTitle="No packs issued yet"
            emptyDescription="Each pack built above is listed here and kept in Saved Reports, exactly as it went out."
            columns={[
              {
                title: "Month",
                key: "month",
                width: ISSUED_PACKS_FIXED_WIDTHS[0],
                render: (_, row) => monthLabel(row.monthKey),
              },
              flexColumn<IssuedPackRow>({
                title: "Pack",
                key: "pack",
                render: (_: unknown, row: IssuedPackRow) => (
                  <span
                    title={[
                      row.packName ?? "Reports chosen at the time",
                      row.missing.length > 0 ? `not read: ${row.missing.join(", ")}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  >
                    {row.packName ?? <Typography.Text type="secondary">Reports chosen at the time</Typography.Text>}
                    {row.missing.length > 0 ? (
                      <Typography.Text type="warning">
                        {" · "}
                        {row.missing.length === 1 ? `${row.missing[0]} not read` : `${row.missing.length} reports not read`}
                      </Typography.Text>
                    ) : null}
                    {row.archived ? (
                      <>
                        {" "}
                        <StatusTag status="archived" />
                      </>
                    ) : null}
                  </span>
                ),
              }),
              {
                title: "Reports",
                key: "reports",
                align: "right",
                width: ISSUED_PACKS_FIXED_WIDTHS[1],
                render: (_, row) => row.reports.length,
              },
              {
                title: "Pages",
                dataIndex: "pageCount",
                align: "right",
                width: ISSUED_PACKS_FIXED_WIDTHS[2],
              },
              {
                title: "Ties",
                key: "ties",
                width: ISSUED_PACKS_FIXED_WIDTHS[3],
                render: (_, row) => {
                  const summary = tiesSummary(row.checks);
                  return <StatusTag status="ties" looks={{ ties: { tone: summary.tone, label: summary.text } }} />;
                },
              },
              {
                title: "Issued",
                dataIndex: "issuedAt",
                width: ISSUED_PACKS_FIXED_WIDTHS[4],
                render: (value: string) => <time dateTime={value}>{formatDateTime(value, timeZone)}</time>,
              },
              {
                title: "By",
                dataIndex: "issuedBy",
                ellipsis: true,
                width: ISSUED_PACKS_FIXED_WIDTHS[5],
                render: (value: string | null) => value ?? "—",
              },
              actionsColumn<IssuedPackRow>({
                width: ISSUED_PACKS_FIXED_WIDTHS[6],
                actions: (row) => [
                  <IconActionButton
                    key="download"
                    label={`Download the ${monthLabel(row.monthKey)} pack`}
                    icon={<DownloadOutlined />}
                    loading={downloading === row.id}
                    onClick={() => void download(row)}
                  />,
                ],
              }),
            ]}
          />
          <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
            {total > shown
              ? `The latest ${shown} of ${plural(total, "pack")} issued. `
              : null}
            Every pack issued is kept in <Link href="/reports/saved">Saved Reports</Link>, where it can be opened or archived.
          </Typography.Paragraph>
        </>
      )}
    </Card>
  );
}
