/**
 * Signing out, the one way every button does it (3.0.50).
 *
 * Supabase's signOut() with no argument signs the account out everywhere: it
 * ends every session the account holds, on every browser and phone. Every
 * Sign out button in One Book called it that way, so one person signing out
 * at the end of their day signed out everyone else using the same account,
 * mid-close. Item 08 of the enhancement proposal found it as people arriving
 * at the sign-in screen with no reason given; the sessions table showed every
 * session of the shared account ending at once.
 *
 * Sign out now ends this browser's session only. Ending every session is a
 * separate choice, asked for by name and confirmed (AppShell's account menu),
 * for a lost device or a password someone else may know.
 * tests/unit/sign-out-scope-3050.test.ts fails on any signOut() in the app
 * that does not say which.
 */
export type SignOutScope = "local" | "global";

/**
 * Ends this browser's session ("local"), or every session of the account
 * ("global"). Returns why it failed, or null. The Supabase client is fetched
 * on the click: the shell otherwise has no use for it, and a static import put
 * it on every signed-in page.
 */
export async function signOutOf(scope: SignOutScope): Promise<string | null> {
  const { createSupabaseBrowserClient } = await import("@/lib/db/client");
  const { error } = await createSupabaseBrowserClient().auth.signOut({ scope });
  return error ? error.message : null;
}
