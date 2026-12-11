"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bell,
  FileText,
  Truck,
  Timer,
  ShieldCheck,
  MessageCircle,
  TrendingDown,
  BellOff,
} from "lucide-react";
import { cn, timeAgo } from "@/lib/utils";
import { mapActivityType } from "@/lib/api/mappers";

interface NotificationItem {
  id: string;
  type: string;
  message: string;
  actor: string | null;
  timestamp: string;
}

const iconMap = {
  quotation: { icon: FileText, color: "mod-quotation" },
  pod: { icon: Truck, color: "mod-pod" },
  detention: { icon: Timer, color: "mod-detention" },
  audit: { icon: ShieldCheck, color: "mod-audit" },
  tracking: { icon: MessageCircle, color: "mod-tracking" },
  churn: { icon: TrendingDown, color: "mod-churn" },
} as const;

const SEEN_STORAGE_KEY = "fp_notifications_last_seen_at";

/**
 * Real notification feed in the Topbar bell, backed by the same
 * ActivityItem data the dashboard's "Live Activity" card uses. "Unread"
 * is tracked client-side only (there's no per-user read-state table in
 * the schema yet) by comparing each item's timestamp against the last
 * time the user opened this dropdown, persisted in localStorage so the
 * count doesn't reset on every page navigation.
 */
export function NotificationsDropdown() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  // Lazy initializer (not an effect) avoids an extra render pass, and
  // localStorage is only ever read here on the client since this whole
  // component is already "use client".
  const [lastSeenAt, setLastSeenAt] = useState<string | null>(() =>
    typeof window === "undefined" ? null : localStorage.getItem(SEEN_STORAGE_KEY)
  );
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/notifications", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setItems(data.notifications ?? []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const unreadCount = lastSeenAt
    ? items.filter((i) => new Date(i.timestamp) > new Date(lastSeenAt)).length
    : items.length;

  function handleToggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      const now = new Date().toISOString();
      localStorage.setItem(SEEN_STORAGE_KEY, now);
      setLastSeenAt(now);
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={handleToggle}
        className="relative shrink-0 rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-0.5 text-[9px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-80 overflow-hidden rounded-xl border border-border bg-card shadow-lg sm:w-96">
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-foreground">Notifications</p>
            <p className="text-xs text-muted-foreground">Latest activity across all modules</p>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading…</p>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                <BellOff className="h-6 w-6 text-muted-foreground opacity-50" />
                <p className="text-sm text-muted-foreground">No notifications yet</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {items.map((item) => {
                  const type = mapActivityType(item.type);
                  const conf = iconMap[type];
                  const Icon = conf.icon;
                  const isUnread = lastSeenAt
                    ? new Date(item.timestamp) > new Date(lastSeenAt)
                    : false;
                  return (
                    <li
                      key={item.id}
                      className={cn(
                        "flex items-start gap-3 px-4 py-3",
                        isUnread && "bg-accent/40"
                      )}
                    >
                      <div
                        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: `var(--${conf.color}-soft)` }}
                      >
                        <Icon className="h-4 w-4" style={{ color: `var(--${conf.color})` }} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-snug text-foreground">{item.message}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {item.actor ?? "System"} · {timeAgo(item.timestamp)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
