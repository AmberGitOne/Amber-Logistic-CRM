"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { UserMenu } from "@/components/layout/user-menu";
import { NotificationsDropdown } from "@/components/layout/notifications-dropdown";
import { TopbarSearch } from "@/components/layout/topbar-search";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import { getPageMeta } from "@/config/modules";
import type { AuthUser } from "@/lib/session";

/**
 * Client component so it can derive the title/description from the current
 * pathname via usePathname() — this lets the Topbar update instantly on
 * client-side navigation without the parent layout re-rendering or
 * individual pages needing to pass title/description as props.
 */
export function Topbar({ user }: { user: AuthUser | null }) {
  const pathname = usePathname();
  const { title, description } = getPageMeta(pathname);
  const [navOpen, setNavOpen] = useState(false);

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-4 border-b border-border bg-card/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/60 lg:px-6">
      <button
        onClick={() => setNavOpen(true)}
        aria-label="Open menu"
        className="lg:hidden rounded-md p-2 hover:bg-muted"
      >
        <Menu className="h-5 w-5" />
      </button>
      <MobileNavDrawer open={navOpen} onClose={() => setNavOpen(false)} />

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-semibold text-foreground sm:text-lg">
          {title}
        </h1>
        {description && (
          <p className="hidden truncate text-xs text-muted-foreground sm:block">
            {description}
          </p>
        )}
      </div>

      <TopbarSearch />

      <NotificationsDropdown />

      <div className="hidden items-center gap-2 sm:flex">
        <Badge variant="success" className="hidden lg:inline-flex">
          ● All systems operational
        </Badge>
      </div>

      {user && <UserMenu user={user} />}
    </header>
  );
}
