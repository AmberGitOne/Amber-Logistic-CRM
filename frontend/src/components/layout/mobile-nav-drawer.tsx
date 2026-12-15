"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, Ship } from "lucide-react";
import { cn } from "@/lib/utils";
import { PRIMARY_NAV, SECONDARY_NAV } from "@/config/modules";

/**
 * Full-height slide-in nav drawer for mobile/tablet widths (the real
 * Sidebar is `hidden lg:flex`, so below that breakpoint this is the only
 * way to reach every nav item — including ones MobileNav's 5-item bottom
 * bar doesn't have room for, like Settings and Email Inbox). Opened by the
 * Topbar's hamburger button; closes on backdrop click, Escape, or picking
 * a link.
 *
 * Rendered via a portal straight into document.body rather than inline
 * inside Topbar's JSX. Topbar's <header> uses backdrop-blur, and per the
 * CSS spec, backdrop-filter (like filter/transform) makes an element
 * establish a NEW containing block for any `position: fixed` descendants —
 * so a fixed-position drawer nested inside that header would be clipped to
 * the header's own small box instead of covering the viewport, regardless
 * of z-index. Portaling to document.body sidesteps that entirely.
 */
export function MobileNavDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();

  // Auto-close whenever the route actually changes (i.e. a nav link was followed).
  useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    // Prevent the page behind the drawer from scrolling while it's open.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  // `open` starts false and only a click sets it, so document.body is never
  // touched during server rendering.
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] lg:hidden" role="dialog" aria-modal="true">
      <button
        aria-label="Close menu"
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />

      <div className="relative flex h-full w-72 max-w-[80vw] flex-col bg-[var(--sidebar)] text-[var(--sidebar-foreground)] shadow-xl">
        <div className="flex h-16 shrink-0 items-center justify-between gap-2.5 border-b border-[var(--sidebar-border)] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-700">
              <Ship className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight text-white">FreightPilot</p>
              <p className="truncate text-[11px] leading-tight text-slate-400">AI-CRM for Logistics</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-md p-2 text-slate-300 hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Workspace
          </p>
          {PRIMARY_NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group relative mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
                )}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-blue-400" />
                )}
                <Icon className={cn("h-[18px] w-[18px] shrink-0", active && "text-blue-400")} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          <div className="mt-4 border-t border-[var(--sidebar-border)] pt-4">
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              System
            </p>
            {SECONDARY_NAV.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    active ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>,
    document.body
  );
}
