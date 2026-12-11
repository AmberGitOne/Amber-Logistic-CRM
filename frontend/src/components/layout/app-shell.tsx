import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { MobileNav } from "@/components/layout/mobile-nav";
import type { AuthUser } from "@/lib/session";

/**
 * Rendered exactly ONCE, by app/(shell)/layout.tsx — Next.js keeps this
 * mounted across client-side navigations between any of the pages inside
 * the (shell) route group, so the sidebar/topbar never re-fetch or
 * re-mount on navigation; only `children` (the active page) swaps out.
 * Individual pages must NOT render their own <AppShell> anymore.
 */
export function AppShell({
  user,
  children,
}: {
  user: AuthUser | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen w-full bg-background">
      <Sidebar />
      <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col">
        <Topbar user={user} />
        <main className="flex-1 overflow-x-hidden px-4 py-5 pb-24 lg:px-6 lg:pb-6">
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
