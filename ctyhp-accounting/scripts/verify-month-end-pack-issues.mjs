/**
 * Behavioural verification of migration 0204: named month-end packs and
 * issued packs (3.0.49).
 *
 * Everything happens inside ONE transaction that is always rolled back: 0204
 * is applied to `public` when it is not there yet, real rows are written as a
 * real administrator, and none of it survives. Then the same migration, as
 * each company receives it (planCompanySchema, as scripts/migrate.mjs runs
 * it), is applied to every company schema inside a savepoint that is rolled
 * back too — it proves the retargeted SQL runs, and leaves nothing.
 *
 * Run: node --env-file=.env.local scripts/verify-month-end-pack-issues.mjs
 */
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { planCompanySchema } from "../lib/domain/schema-template.ts";

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = "0204_month_end_pack_issues.sql";

const client = new pg.Client({
  connectionString: process.env.SUPABASE_DB_URL,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 30_000,
});

let passed = 0;
let failed = 0;

function check(label, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

const one = async (sql, params = []) => (await client.query(sql, params)).rows[0];

async function scenario(name, body) {
  console.log(`\n== ${name}`);
  await client.query("savepoint case_start");
  try {
    await body();
  } catch (error) {
    failed += 1;
    console.log(`  FAIL  scenario threw — ${error.message}`);
  } finally {
    await client.query("rollback to savepoint case_start");
  }
}

/** Attempt a call and return the refusal message, or null when it succeeded. */
async function refusal(sql, params) {
  await client.query("savepoint before_call");
  try {
    await client.query(sql, params);
    await client.query("release savepoint before_call");
    return null;
  } catch (error) {
    await client.query("rollback to savepoint before_call");
    return error.message;
  }
}

const hash = () => randomUUID().replaceAll("-", "").padEnd(64, "0").slice(0, 64);
const path = () => `public/${randomUUID()}.pdf`;

const issue = (packId, reports = ["balance-sheet", "trial-balance"]) =>
  client.query(
    `select acc_issue_month_end_pack($1, '2026-10-01', '2026-10-31', 'pack.pdf', $2, 4096, $3,
                                     $4, $5, 12, $6::jsonb, '{}') as ids`,
    [
      "Month-end pack · October 2026",
      path(),
      hash(),
      packId,
      reports,
      JSON.stringify([{ label: "Trial Balance debits equal credits", ties: true, differenceMinor: 0 }]),
    ],
  );

await client.connect();
await client.query("begin");
try {
  const sql = await readFile(join(projectRoot, "supabase", "migrations", FILE), "utf8");
  const applied = await one(`select 1 as yes from acc_schema_migrations where filename = $1`, [FILE]);
  if (applied) console.log(`${FILE} is already applied to public; verifying it as it stands.`);
  else {
    await client.query(sql);
    console.log(`Applied ${FILE} to public inside the transaction (never committed).`);
  }

  const admin = await one(
    `select id from acc_app_user where role = 'admin' and status = 'active' order by created_at limit 1`,
  );
  if (!admin) throw new Error("no active admin to authenticate as");
  const asUser = (id) =>
    client.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: id, role: "authenticated" })]);
  await asUser(admin.id);

  await scenario("a set of reports is named, and its namer recorded", async () => {
    const { id } = await one(`select acc_save_month_end_pack(null, '  Board pack ', $1) as id`, [["balance-sheet", "trial-balance"]]);
    const row = await one(`select * from acc_month_end_pack where id = $1`, [id]);
    check("the name was trimmed", row?.name === "Board pack", row?.name);
    check("the pack is active", row?.status === "active");
    check("the namer was stamped", row?.created_by === admin.id);
    const audit = await one(`select action from acc_audit_log where table_name = 'acc_month_end_pack' and record_id = $1`, [id]);
    check("naming it was audited", audit?.action === "insert", audit?.action);
    const again = await refusal(`select acc_save_month_end_pack(null, 'BOARD PACK', $1)`, [["balance-sheet"]]);
    check("a second live pack of the same name is refused", /already a pack named/.test(again ?? ""), again ?? "accepted");
    const bad = await refusal(`select acc_save_month_end_pack(null, 'Other', $1)`, [["Balance Sheet; drop"]]);
    check("a report key of the wrong shape is refused", /not a report a pack can hold/.test(bad ?? ""), bad ?? "accepted");
    await client.query(`select acc_save_month_end_pack($1, 'Board pack (monthly)', $2)`, [id, ["balance-sheet"]]);
    const renamed = await one(`select name, reports from acc_month_end_pack where id = $1`, [id]);
    check("it can be renamed and given other reports", renamed?.name === "Board pack (monthly)" && renamed?.reports.length === 1);
  });

  await scenario("an issued pack is kept as a saved report, under the pack's name as the database has it", async () => {
    const before = await one(
      `select (select count(*)::int from acc_journal_entry) as entries, (select count(*)::int from acc_journal_line) as lines`,
    );
    const { id: packId } = await one(`select acc_save_month_end_pack(null, 'Board pack', $1) as id`, [["balance-sheet", "trial-balance"]]);
    const { ids } = (await issue(packId)).rows[0];
    const report = await one(`select * from acc_saved_report where id = $1`, [ids.saved_report_id]);
    check("the PDF is a saved report from Month-end pack", report?.source === "month_end_pack" && report?.mime_type === "application/pdf");
    check("its uploader is the issuer", report?.uploaded_by === admin.id);
    const row = await one(`select *, period_start::text as month_start from acc_month_end_pack_issue where id = $1`, [ids.issue_id]);
    check("the issue points at it", row?.saved_report_id === ids.saved_report_id);
    check("the issue carries the pack's name from the database", row?.pack_name === "Board pack", row?.pack_name);
    check(
      "the issue keeps the month, pages and ties",
      row?.month_start === "2026-10-01" && row?.page_count === 12 && row?.checks.length === 1,
      `${row?.month_start} ${row?.page_count} ${row?.checks?.length}`,
    );
    check("the issuer is recorded", row?.issued_by === admin.id);
    const audit = await one(`select action from acc_audit_log where table_name = 'acc_month_end_pack_issue' and record_id = $1`, [ids.issue_id]);
    check("issuing was audited as issued", audit?.action === "issue", audit?.action);
    const after = await one(
      `select (select count(*)::int from acc_journal_entry) as entries, (select count(*)::int from acc_journal_line) as lines`,
    );
    check("nothing moved in the ledger", before.entries === after.entries && before.lines === after.lines);

    await client.query(`select acc_archive_month_end_pack($1)`, [packId]);
    const kept = await one(`select pack_name from acc_month_end_pack_issue where id = $1`, [ids.issue_id]);
    check("archiving the pack leaves the issue its name", kept?.pack_name === "Board pack");
    const gone = await refusal(`select acc_issue_month_end_pack('x', '2026-10-01', '2026-10-31', 'pack.pdf', $1, 10, $2, $3, $4, 1, '[]'::jsonb, '{}')`, [
      path(),
      hash(),
      packId,
      ["balance-sheet"],
    ]);
    check("issuing under an archived pack is refused", /not here any more/.test(gone ?? ""), gone ?? "accepted");
  });

  await scenario("an issue without a named pack is kept with no name", async () => {
    const { ids } = (await issue(null)).rows[0];
    const row = await one(`select pack_id, pack_name from acc_month_end_pack_issue where id = $1`, [ids.issue_id]);
    check("no pack and no name", row?.pack_id === null && row?.pack_name === null);
  });

  await scenario("only issuing writes the pack's source, and only in the company's own folder", async () => {
    const upload = await refusal(
      `select acc_register_saved_report('Fake pack', 'month_end_pack', null, null, null, 'x.pdf', $1, 'application/pdf', 10, $2)`,
      [path(), hash()],
    );
    check("an upload cannot claim to be an issued pack", /kept when it is issued/.test(upload ?? ""), upload ?? "accepted");
    const elsewhere = await refusal(
      `select acc_issue_month_end_pack('x', '2026-10-01', '2026-10-31', 'pack.pdf', $1, 10, $2, null, $3, 1, '[]'::jsonb, '{}')`,
      [`another_company/${randomUUID()}.pdf`, hash(), ["balance-sheet"]],
    );
    check("a path outside this company's folder is refused", /own folder/.test(elsewhere ?? ""), elsewhere ?? "accepted");
    const ordinary = await refusal(
      `select acc_register_saved_report('Wave P&L', 'wave', null, null, null, 'x.csv', $1, 'text/csv', 10, $2)`,
      [`public/${randomUUID()}.csv`, hash()],
    );
    check("an ordinary upload is still saved", ordinary === null, ordinary ?? "");
  });

  await scenario("someone without Manage supporting documents can do none of it", async () => {
    await asUser(randomUUID());
    const name = await refusal(`select acc_save_month_end_pack(null, 'Mine', $1)`, [["balance-sheet"]]);
    check("naming is refused", /Not authorized/.test(name ?? ""), name ?? "accepted");
    const issued = await refusal(
      `select acc_issue_month_end_pack('x', '2026-10-01', '2026-10-31', 'pack.pdf', $1, 10, $2, null, $3, 1, '[]'::jsonb, '{}')`,
      [path(), hash(), ["balance-sheet"]],
    );
    check("issuing is refused", /Not authorized/.test(issued ?? ""), issued ?? "accepted");
    await asUser(admin.id);
  });

  // Every company, as migrate.mjs would apply it, rolled back each time.
  const { rows: companies } = await client.query(
    `select schema_name from onebook.company where schema_name <> 'public' order by display_order`,
  );
  console.log(`\n== the migration as each of ${companies.length} companies receives it`);
  for (const { schema_name: schema } of companies) {
    const done = await one(`select 1 as yes from ${schema}.acc_schema_migrations where filename = $1`, [FILE]);
    if (done) {
      check(`${schema}: already applied`, true);
      continue;
    }
    const plan = planCompanySchema([{ file: FILE, sql }], schema);
    await client.query("savepoint company");
    try {
      await client.query(`set local search_path = ${schema}, extensions`);
      for (const statement of plan.statements) await client.query(statement);
      const made = await one(
        `select count(*)::int as n from information_schema.tables where table_schema = $1 and table_name in ('acc_month_end_pack', 'acc_month_end_pack_issue')`,
        [schema],
      );
      check(`${schema}: applies cleanly, both tables in its own schema${plan.skipped.length ? ` (${plan.skipped.length} global held back)` : ""}`, made.n === 2, `${made.n} tables`);
    } catch (error) {
      check(`${schema}: applies cleanly`, false, error.message);
    } finally {
      await client.query("rollback to savepoint company");
      await client.query("set local search_path = public, extensions");
    }
  }
} finally {
  await client.query("rollback");
  await client.end();
}

console.log(`\n${passed} passed, ${failed} failed. Everything was rolled back.`);
process.exitCode = failed > 0 ? 1 : 0;
