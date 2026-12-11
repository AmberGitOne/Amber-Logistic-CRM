"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Loader2,
  FileText,
  MessageCircle,
  Truck,
  Timer,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SearchResult {
  id: string;
  module: "quotation" | "shipment" | "pod" | "detention" | "audit" | "customer";
  title: string;
  subtitle: string;
  href: string;
}

const MODULE_META: Record<SearchResult["module"], { label: string; icon: typeof Search }> = {
  quotation: { label: "Quotations", icon: FileText },
  shipment: { label: "Shipment Tracking", icon: MessageCircle },
  pod: { label: "POD & Invoicing", icon: Truck },
  detention: { label: "Detention Recovery", icon: Timer },
  audit: { label: "Carrier Invoice Audit", icon: ShieldCheck },
  customer: { label: "Customers", icon: Users },
};

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 250;

/**
 * Real global search across every CRM module, backed by GET /api/search.
 * Debounced to avoid firing a request on every keystroke, grouped by
 * module in the results dropdown, and closes on click-outside or Escape.
 */
export function TopbarSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const trimmedQuery = query.trim();
  const queryTooShort = trimmedQuery.length < MIN_QUERY_LENGTH;

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    // Below the minimum length the dropdown is hidden entirely (see
    // `showDropdown` below), so there's nothing to fetch or reset here —
    // avoids calling setState synchronously inside the effect body for
    // this branch, which is unnecessary since there's no visible stale
    // state to clear while the dropdown isn't rendered anyway.
    if (queryTooShort) return;

    debounceRef.current = setTimeout(() => {
      setLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(trimmedQuery)}`, { cache: "no-store" })
        .then((res) => res.json())
        .then((data) => setResults(data.results ?? []))
        .finally(() => setLoading(false));
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [trimmedQuery, queryTooShort]);

  function handleSelect(result: SearchResult) {
    setOpen(false);
    setQuery("");
    router.push(result.href);
  }

  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    (acc[r.module] ??= []).push(r);
    return acc;
  }, {});

  const showDropdown = open && query.trim().length >= MIN_QUERY_LENGTH;

  return (
    <div className="relative hidden w-72 shrink-0 md:block" ref={ref}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        placeholder="Search shipments, customers, bookings…"
        className="pl-8"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
      />

      {showDropdown && (
        <div className="absolute left-0 top-full z-30 mt-2 w-[26rem] max-w-[90vw] overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching…
              </div>
            ) : results.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                No results for &ldquo;{query.trim()}&rdquo;
              </p>
            ) : (
              Object.entries(grouped).map(([moduleKey, items]) => {
                const meta = MODULE_META[moduleKey as SearchResult["module"]];
                const Icon = meta.icon;
                return (
                  <div key={moduleKey} className="border-b border-border last:border-0">
                    <p className="px-4 pt-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {meta.label}
                    </p>
                    <ul className="pb-1.5">
                      {items.map((r) => (
                        <li key={r.id}>
                          <button
                            onClick={() => handleSelect(r)}
                            className={cn(
                              "flex w-full items-start gap-2.5 px-4 py-2 text-left hover:bg-muted"
                            )}
                          >
                            <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-foreground">
                                {r.title}
                              </span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {r.subtitle}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
