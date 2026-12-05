"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dayjs, { type Dayjs } from "dayjs";
import { Alert, Button, Card, Checkbox, DatePicker, Space, Typography } from "antd";
import { FilePdfOutlined } from "@ant-design/icons";
import {
  DEFAULT_PACK_REPORTS,
  ISSUED_PACKS_SHOWN,
  PACK_REPORTS,
  packReportKeys,
  sameReports,
  type NamedPack,
  type PackReportKey,
} from "@/lib/domain/month-end-pack";
import { formatBaseMoney, plural } from "@/lib/format";
import type { IssuedPackRow } from "@/lib/services/month-end-pack-issues";
import IssuedPacksTable from "./IssuedPacksTable";
import NamedPackPicker from "./NamedPackPicker";
import styles from "./month-end-pack.module.css";

/** Where this browser remembers the reports last chosen. A convenience; the defaults stand without it. */
const CHOICE_KEY = "onebook.month-end-pack.reports";
/** And the named pack they came from (3.0.49). */
const PACK_KEY = "onebook.month-end-pack.pack";

function remembered(): { reports: PackReportKey[] | null; packId: string | null } {
  try {
    const raw = window.localStorage.getItem(CHOICE_KEY);
    const keys = raw ? packReportKeys(JSON.parse(raw) as string[]) : [];
    return { reports: keys.length > 0 ? keys : null, packId: window.localStorage.getItem(PACK_KEY) };
  } catch {
    // Storage blocked or the saved value unreadable: the defaults are the honest answer.
    return { reports: null, packId: null };
  }
}

function remember(keys: readonly PackReportKey[], packId: string | null): void {
  try {
    window.localStorage.setItem(CHOICE_KEY, JSON.stringify(keys));
    if (packId) window.localStorage.setItem(PACK_KEY, packId);
    else window.localStorage.removeItem(PACK_KEY);
  } catch {
    // Remembering is a convenience; the pack is still built from the boxes on screen.
  }
}

type Kept = { kept: true; issueId: string; savedReportId: string } | { kept: false; reason: string };

interface Issued {
  fileName: string;
  pages: number;
  checks: { label: string; ties: boolean; differenceMinor: number }[];
  missing: string[];
  kept: Kept | null;
}

function headerJson<T>(response: Response, name: string, fallback: T): T {
  try {
    const value = response.headers.get(name);
    return value ? (JSON.parse(decodeURIComponent(value)) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Hands the browser the PDF to save. */
function save(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export default function MonthEndPackClient({
  initialMonth,
  today,
  canIssue,
  canRead,
  packs,
  packsError,
  issued: issuedRows,
  issuedTotal,
  issuedError,
}: {
  /** "2026-10": the month being closed, else the one before today's. */
  initialMonth: string;
  today: string;
  canIssue: boolean;
  canRead: boolean;
  packs: NamedPack[];
  packsError: string | null;
  issued: IssuedPackRow[];
  issuedTotal: number;
  issuedError: string | null;
}) {
  const router = useRouter();
  const [month, setMonth] = useState(initialMonth);
  const [chosen, setChosen] = useState<PackReportKey[]>([...DEFAULT_PACK_REPORTS]);
  const [packId, setPackId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);

  useEffect(() => {
    // Read after hydration: the server cannot see this browser's storage.
    const memory = remembered();
    const pack = packs.find((p) => p.id === memory.packId) ?? null;
    /* eslint-disable react-hooks/set-state-in-effect */
    if (memory.reports) setChosen(memory.reports);
    else if (pack) setChosen(pack.reports);
    if (pack) setPackId(pack.id);
    /* eslint-enable react-hooks/set-state-in-effect */
    // Only on arrival: a pack renamed or removed later is handled where it happens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pack = packs.find((p) => p.id === packId) ?? null;
  const fromPack = pack !== null && sameReports(pack.reports, chosen);

  const toggle = (key: PackReportKey, on: boolean) => {
    const next = packReportKeys(on ? [...chosen, key] : chosen.filter((k) => k !== key));
    setChosen(next);
    remember(next, packId);
  };

  const pick = (next: NamedPack | null) => {
    setPackId(next?.id ?? null);
    if (next) {
      setChosen(next.reports);
      remember(next.reports, next.id);
    } else {
      remember(chosen, null);
    }
  };

  async function build() {
    setBusy(true);
    setError(null);
    setIssued(null);
    try {
      const response = await fetch("/api/reports/month-end-pack", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ month, reports: chosen, packId: fromPack ? pack!.id : null }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "The pack could not be built.");
        return;
      }
      const disposition = response.headers.get("content-disposition") ?? "";
      const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `month-end-pack-${month}.pdf`;
      save(await response.blob(), fileName);
      setIssued({
        fileName,
        pages: Number(response.headers.get("x-pack-pages") ?? 0),
        checks: headerJson(response, "x-pack-checks", []),
        missing: headerJson(response, "x-pack-missing", []),
        kept: headerJson<Kept | null>(response, "x-pack-kept", null),
      });
      // The pack just issued joins the list below.
      router.refresh();
    } catch {
      setError("The pack could not be built. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const outOfTie = issued?.checks.filter((c) => !c.ties) ?? [];

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <div className={styles.layout}>
        <Card title="The pack" className={styles.card}>
          <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
            <div>
              <Typography.Text strong>Month</Typography.Text>
              <div>
                <DatePicker
                  picker="month"
                  format="MMMM YYYY"
                  allowClear={false}
                  value={dayjs(`${month}-01`)}
                  disabledDate={(d: Dayjs) => d.format("YYYY-MM") > today.slice(0, 7)}
                  onChange={(d) => d && setMonth(d.format("YYYY-MM"))}
                  aria-label="Month"
                  style={{ width: 220 }}
                />
              </div>
              <Typography.Text type="secondary">Accrual basis. Every report is read at the same moment, so the pack ties to itself.</Typography.Text>
            </div>
            {canRead ? (
              <NamedPackPicker packs={packs} packId={packId} chosen={chosen} canManage={canIssue} error={packsError} onPick={pick} />
            ) : null}
            <div>
              <Typography.Text strong>Reports</Typography.Text>
              <ul className={styles.reports}>
                {PACK_REPORTS.map((report) => (
                  <li key={report.key}>
                    <Checkbox checked={chosen.includes(report.key)} onChange={(e) => toggle(report.key, e.target.checked)}>
                      {report.title}
                    </Checkbox>
                    <Typography.Text type="secondary" className={styles.covers}>
                      {report.covers}
                    </Typography.Text>
                  </li>
                ))}
              </ul>
              <Typography.Text type="secondary">This browser remembers the reports you choose.</Typography.Text>
            </div>
            <Space wrap>
              <Button
                type="primary"
                icon={<FilePdfOutlined />}
                loading={busy}
                disabled={!canIssue || chosen.length === 0}
                onClick={() => void build()}
              >
                Build pack
              </Button>
              <Typography.Text type="secondary">
                {plural(chosen.length, "report")}
                {fromPack ? `, issued as “${pack!.name}”` : ""}
              </Typography.Text>
            </Space>
            {!canIssue ? (
              <Alert type="info" showIcon title="Issuing a month-end pack needs the Manage supporting documents permission." />
            ) : null}
            {busy ? <Typography.Text type="secondary">Reading {plural(chosen.length, "report")} and drawing the pack. A large company can take a minute.</Typography.Text> : null}
            {error ? <Alert type="error" showIcon title={error} /> : null}
          </Space>
        </Card>

        {issued ? (
          <Card title="Issued" className={styles.card}>
            <Space orientation="vertical" size="small" style={{ width: "100%" }} role="status">
              <Typography.Text>
                {issued.fileName}, {plural(issued.pages, "page")}. Your browser has saved it.
              </Typography.Text>
              {issued.kept?.kept ? (
                <Typography.Text>
                  Kept in <Link href="/reports/saved">Saved Reports</Link>, and listed under Issued packs below.
                </Typography.Text>
              ) : issued.kept ? (
                <Alert
                  type="warning"
                  showIcon
                  title="This pack was not kept"
                  description={`${issued.kept.reason} The PDF your browser saved is the only copy.`}
                />
              ) : null}
              {issued.checks.length === 0 ? (
                <Typography.Text type="secondary">No tie can be checked with these reports.</Typography.Text>
              ) : outOfTie.length === 0 ? (
                <Alert type="success" showIcon title={`Every tie holds: ${issued.checks.map((c) => c.label).join("; ")}.`} />
              ) : (
                <Alert
                  type="warning"
                  showIcon
                  title={`${plural(outOfTie.length, "tie")} ${outOfTie.length === 1 ? "does" : "do"} not hold`}
                  description={outOfTie.map((c) => `${c.label}: out by ${formatBaseMoney(c.differenceMinor)}`).join(". ") + ". The cover says by how much on each side."}
                />
              )}
              {issued.missing.length > 0 ? (
                <Alert
                  type="warning"
                  showIcon
                  title={`${plural(issued.missing.length, "report")} could not be read`}
                  description={`${issued.missing.join(", ")}. The pack says why on that report's page; the rest is complete.`}
                />
              ) : null}
            </Space>
          </Card>
        ) : null}
      </div>

      <IssuedPacksTable rows={issuedRows} total={issuedTotal} error={issuedError} canRead={canRead} shown={ISSUED_PACKS_SHOWN} />
    </Space>
  );
}
