"use client";

import type { ReactNode } from "react";
import { Tag } from "antd";
import { sourceLabel, sourceTone, type SourceTone } from "@/lib/domain/entry-detail";
import styles from "./report-paper.module.css";

/**
 * A report as the client's prototype lays one out: a sheet of paper headed by
 * the company, the report's name, the dates it covers, and its basis and
 * currency (`paperHead` in Accounting-System-v3.html).
 */
export function ReportPaper({
  companyName,
  companyLines,
  title,
  range,
  basis = "Accrual basis",
  currencyCode,
  children,
}: {
  companyName: string;
  /** How to reach the company, under its name, on a report sent outside it such as a customer statement (3.0.45). */
  companyLines?: readonly string[];
  title: string;
  range: string;
  basis?: string;
  currencyCode: string;
  children?: ReactNode;
}) {
  return (
    <section className={styles.paper} aria-label={title}>
      <header className={styles.head}>
        <div className={styles.company}>{companyName}</div>
        {companyLines && companyLines.length > 0 ? (
          <div className={styles.companyLines}>{companyLines.join(" · ")}</div>
        ) : null}
        <div className={styles.reportName}>{title}</div>
        <div className={styles.range}>{range}</div>
        <div className={styles.basis}>
          {basis} · {currencyCode}
        </div>
      </header>
      {children}
    </section>
  );
}

export interface StatItem {
  label: string;
  value: ReactNode;
  /** Shown in the danger colour, as the prototype does for questions raised. */
  danger?: boolean;
}

/** The figures that sit above a report, in one grey band. */
export function StatRow({ items }: { items: StatItem[] }) {
  return (
    <div className={styles.statRow}>
      {items.map((s) => (
        <div key={s.label} className={styles.stat}>
          <span className={styles.statLabel}>{s.label}</span>
          <span className={`${styles.statValue}${s.danger ? ` ${styles.statValueDanger}` : ""}`}>{s.value}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * `reason`, on an unavailable check, says why when running it again would not
 * help — the reader's role cannot see what it reads (3.0.46).
 */
export type SectionState = { kind: "found"; count: number } | { kind: "clear" } | { kind: "unavailable"; reason?: string };

/**
 * One check of a review report: its question, how many it found, why it
 * matters, then either what it found or a plain "No exceptions."
 */
export function ReportSection({
  title,
  note,
  state,
  why,
  children,
}: {
  title: string;
  note: ReactNode;
  state: SectionState;
  why: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={styles.section}>
      <div className={styles.sectionHead}>
        <strong className={styles.sectionTitle}>{title}</strong>
        <span className={styles.sectionNote}>{note}</span>
        {state.kind === "found" ? (
          <Tag color="orange">{state.count} to look at</Tag>
        ) : state.kind === "clear" ? (
          <Tag color="green">Nothing found</Tag>
        ) : (
          <Tag color="red">Could not run</Tag>
        )}
      </div>
      <p className={styles.why}>{why}</p>
      {state.kind === "found" ? (
        <div className={styles.det}>{children}</div>
      ) : state.kind === "clear" ? (
        <div className={styles.clear}>No exceptions.</div>
      ) : state.reason ? (
        <div className={styles.muted}>
          This check could not be run: {state.reason}. It is not saying the books are clear.
        </div>
      ) : (
        <div className={styles.muted}>This check could not be run, so it is not saying the books are clear.</div>
      )}
    </div>
  );
}

/** The closing note under a report. */
export function ReportFoot({ children }: { children: ReactNode }) {
  // Running text: a link in it is underlined (accounting-prose, 3.0.30).
  return <div className={`${styles.foot} accounting-prose`}>{children}</div>;
}

const TONE_COLOR: Record<SourceTone, string | undefined> = {
  sales: "green",
  purchases: "volcano",
  cash: "cyan",
  ledger: undefined,
};

/** What kind of entry a row is, and its number: the prototype's `typeTag`. */
export function SourceTag({ sourceType, number }: { sourceType: string; number?: string | null }) {
  return (
    <span style={{ whiteSpace: "nowrap" }}>
      <Tag color={TONE_COLOR[sourceTone(sourceType)]} style={{ marginInlineEnd: 6 }}>
        {sourceLabel(sourceType)}
      </Tag>
      {number ? <span className={styles.mono}>{number}</span> : null}
    </span>
  );
}

export { styles as reportPaperStyles };
