import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The route that issues a month-end pack (3.0.48): signed in, holding the
 * Manage supporting documents permission, a month and known reports; it
 * answers with the PDF and says on headers how many pages and how it tied.
 */
const getUser = vi.fn();
const hasPermission = vi.fn();
const buildMonthEndPack = vi.fn();
const getNamedPack = vi.fn();
const keepIssuedPack = vi.fn();

vi.mock("@/lib/db/server", () => ({ createSupabaseServerClient: async () => ({ auth: { getUser } }) }));
vi.mock("@/lib/db/company", () => ({ activeSchema: async () => "co_example" }));
vi.mock("@/lib/services/month-end-pack-issues", () => ({
  getNamedPack: (...a: unknown[]) => getNamedPack(...a),
  keepIssuedPack: (...a: unknown[]) => keepIssuedPack(...a),
}));
vi.mock("@/lib/services/access", () => ({ hasPermission: (...a: unknown[]) => hasPermission(...a) }));
vi.mock("@/lib/services/month-end-pack", () => ({
  MonthEndPackError: class extends Error {},
  buildMonthEndPack: (...a: unknown[]) => buildMonthEndPack(...a),
}));

const { POST } = await import("@/app/api/reports/month-end-pack/route");

function request(body: unknown): Request {
  return new Request("http://localhost/api/reports/month-end-pack", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/reports/month-end-pack", () => {
  beforeEach(() => {
    getUser.mockReset().mockResolvedValue({ data: { user: { id: "u1", email: "dana@example.test" } } });
    hasPermission.mockReset().mockResolvedValue(true);
    buildMonthEndPack.mockReset().mockResolvedValue({
      pdf: { bytes: new Uint8Array([37, 80, 68, 70]), pageCount: 14, contents: [] },
      month: { key: "2026-10", from: "2026-10-01", to: "2026-10-31", yearStart: "2026-01-01", label: "October 2026" },
      fileName: "Example-Co-month-end-pack-2026-10",
      checks: [
        { key: "trial-balance", label: "Trial Balance debits equal credits", ties: true, differenceMinor: 0 },
        { key: "cash", label: "Cash at the month's end agrees with the Balance Sheet", ties: false, differenceMinor: 1_250 },
      ],
      sections: [
        { key: "balance-sheet", title: "Balance Sheet", read: true },
        { key: "exceptions", title: "Exception Report", read: false },
      ],
    });
    getNamedPack.mockReset().mockResolvedValue(null);
    keepIssuedPack.mockReset().mockResolvedValue({ kept: true, issueId: "i1", savedReportId: "r1" });
  });

  it("answers with the PDF, named for the company and month, with its pages, ties and missing reports on headers", async () => {
    const response = await POST(request({ month: "2026-10", reports: ["exceptions", "balance-sheet", "unknown"] }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="Example-Co-month-end-pack-2026-10.pdf"');
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-pack-pages")).toBe("14");
    expect(JSON.parse(decodeURIComponent(response.headers.get("x-pack-checks") ?? ""))).toEqual([
      { label: "Trial Balance debits equal credits", ties: true, differenceMinor: 0 },
      { label: "Cash at the month's end agrees with the Balance Sheet", ties: false, differenceMinor: 1_250 },
    ]);
    expect(JSON.parse(decodeURIComponent(response.headers.get("x-pack-missing") ?? ""))).toEqual(["Exception Report"]);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([37, 80, 68, 70]));
    // Unknown reports are dropped and the rest put in the catalog's order.
    expect(buildMonthEndPack.mock.calls[0][1]).toMatchObject({ monthKey: "2026-10", reports: ["balance-sheet", "exceptions"], issuedBy: "dana@example.test" });
  });

  it("refuses someone not signed in", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect((await POST(request({ month: "2026-10", reports: ["balance-sheet"] }))).status).toBe(401);
    expect(buildMonthEndPack).not.toHaveBeenCalled();
  });

  it("refuses someone without the Manage supporting documents permission", async () => {
    hasPermission.mockResolvedValue(false);
    const response = await POST(request({ month: "2026-10", reports: ["balance-sheet"] }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "Issuing a month-end pack needs the Manage supporting documents permission." });
    expect(hasPermission.mock.calls[0][1]).toBe("documents.manage");
  });

  it("refuses a body that is not a month and at least one known report", async () => {
    for (const body of ["not json", { month: "October", reports: ["balance-sheet"] }, { month: "2026-10", reports: [] }, { month: "2026-10", reports: ["unknown"] }]) {
      expect((await POST(request(body))).status).toBe(400);
    }
    expect(buildMonthEndPack).not.toHaveBeenCalled();
  });

  it("keeps the pack it issues (3.0.49), and says so on a header", async () => {
    const response = await POST(request({ month: "2026-10", reports: ["balance-sheet", "exceptions"] }));
    expect(JSON.parse(decodeURIComponent(response.headers.get("x-pack-kept") ?? ""))).toEqual({ kept: true, issueId: "i1", savedReportId: "r1" });
    const [, folder, kept] = keepIssuedPack.mock.calls[0];
    expect(folder).toBe("co_example");
    expect(kept).toMatchObject({
      title: "Month-end pack · October 2026",
      fileName: "Example-Co-month-end-pack-2026-10.pdf",
      periodStart: "2026-10-01",
      periodEnd: "2026-10-31",
      packId: null,
      reports: ["balance-sheet", "exceptions"],
      pageCount: 14,
      missing: ["Exception Report"],
    });
  });

  it("issues under a named pack only while the reports are still exactly the pack's", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    getNamedPack.mockResolvedValue({ id, name: "Board pack", reports: ["balance-sheet", "exceptions"] });
    await POST(request({ month: "2026-10", reports: ["exceptions", "balance-sheet"], packId: id }));
    expect(keepIssuedPack.mock.calls[0][2]).toMatchObject({ packId: id, title: "Board pack · October 2026" });

    keepIssuedPack.mockClear();
    await POST(request({ month: "2026-10", reports: ["balance-sheet"], packId: id }));
    expect(keepIssuedPack.mock.calls[0][2]).toMatchObject({ packId: null, title: "Month-end pack · October 2026" });
  });

  it("still answers with the PDF when the pack could not be kept, and says why", async () => {
    keepIssuedPack.mockRejectedValue(new Error("Bucket unavailable"));
    const response = await POST(request({ month: "2026-10", reports: ["balance-sheet"] }));
    expect(response.status).toBe(200);
    expect(JSON.parse(decodeURIComponent(response.headers.get("x-pack-kept") ?? ""))).toEqual({ kept: false, reason: "Bucket unavailable" });
  });
});
