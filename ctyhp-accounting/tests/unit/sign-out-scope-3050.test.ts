import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 3.0.50: signing out ends this browser's session only.
 *
 * Supabase's signOut() with no argument ends every session the account holds.
 * Every Sign out button called it that way, so one person signing out signed
 * out everyone sharing the account, wherever they were (item 08 of the
 * enhancement proposal: people arriving at the sign-in screen mid-close).
 * Ending every session is now its own, confirmed, choice.
 */

const ROOT = process.cwd();

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(ts|tsx|mjs)$/.test(entry)) out.push(full);
  }
  return out;
}

describe("every sign-out in the app says which sessions it ends", () => {
  const files = ["app", "components", "lib", "scripts"].flatMap((dir) => sourceFiles(join(ROOT, dir))).concat(join(ROOT, "proxy.ts"));

  it("has no signOut() that leaves the scope to Supabase's default of every device", () => {
    const bare = files.filter((file) => /\.signOut\(\s*\)/.test(readFileSync(file, "utf8"))).map((file) => relative(ROOT, file));
    expect(bare, "Pass { scope: \"local\" }, or \"global\" for a confirmed sign-out of every device").toEqual([]);
  });

  it("ends every session in one place only: the confirmed Sign out everywhere", () => {
    const global = files
      .filter((file) => !file.endsWith(join("lib", "client", "sign-out.ts")))
      .filter((file) => /signOut(Of)?\(\s*(\{\s*scope:\s*)?["']global["']/.test(readFileSync(file, "utf8")))
      .map((file) => relative(ROOT, file));
    expect(global).toEqual([join("components", "AppShell.tsx")]);
    const shell = readFileSync(join(ROOT, "components", "AppShell.tsx"), "utf8");
    const everywhere = shell.slice(shell.indexOf("function signOutEverywhere"));
    // Asked for by name, and only after a confirmation that starts on Cancel.
    expect(everywhere.slice(0, everywhere.indexOf('signOutOf("global")'))).toMatch(/modal\.confirm\(\s*destructiveConfirmProps\(/);
    expect(shell).toMatch(/label: "Sign out everywhere…"/);
  });

  it("signs out of this browser from the account menu's Sign out", () => {
    const shell = readFileSync(join(ROOT, "components", "AppShell.tsx"), "utf8");
    const signOut = shell.slice(shell.indexOf("async function signOut()"), shell.indexOf("function signOutEverywhere"));
    expect(signOut).toMatch(/signOutOf\("local"\)/);
  });
});

/* ------------------------------------------------ the helper itself */

const signOut = vi.fn();
vi.mock("@/lib/db/client", () => ({ createSupabaseBrowserClient: () => ({ auth: { signOut } }) }));
const { signOutOf } = await import("@/lib/client/sign-out");

describe("signOutOf", () => {
  beforeEach(() => signOut.mockReset().mockResolvedValue({ error: null }));

  it("passes the scope it is given, and says nothing when it worked", async () => {
    expect(await signOutOf("local")).toBeNull();
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    await signOutOf("global");
    expect(signOut).toHaveBeenLastCalledWith({ scope: "global" });
  });

  it("says why when the auth server refused", async () => {
    signOut.mockResolvedValue({ error: { message: "Network request failed" } });
    expect(await signOutOf("global")).toBe("Network request failed");
  });
});
