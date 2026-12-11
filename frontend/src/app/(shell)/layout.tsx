import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/lib/session";

/**
 * Persistent shell layout for every authenticated page (dashboard + all
 * module pages). Next.js keeps this component instance mounted across
 * client-side navigations between routes inside this (shell) route group
 * — the sidebar and topbar chrome are built exactly once per session
 * instead of being torn down and rebuilt on every single click, which is
 * what made navigation feel slow/janky even after the backend was fast.
 *
 * Individual page.tsx files under this group should return their content
 * directly (no <AppShell> wrapper) and fetch only their own page data —
 * `getCurrentUser()` here is deduped via React's cache() with any call a
 * page itself makes, so it's never fetched twice per navigation.
 */
export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return <AppShell user={user}>{children}</AppShell>;
}
