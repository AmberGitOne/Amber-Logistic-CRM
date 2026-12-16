"use client";

import { useState, useEffect } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { LeadDialog } from "@/components/leads/lead-dialog";
import { LEAD_SOURCE_LABELS, LEAD_STATUS_LABELS, type Lead, type LeadStatus } from "@/lib/lead-types";

/** Matches the backend's 2-minute mailbox check. */
const LIST_REFRESH_MS = 2 * 60 * 1000;
/** Wait for a pause in typing before searching. */
const SEARCH_DELAY_MS = 300;

const STATUS_VARIANT: Record<LeadStatus, BadgeProps["variant"]> = {
  NEW: "info",
  CONTACTED: "default",
  QUOTATION_SENT: "default",
  FOLLOW_UP: "warning",
  DEAL_CLOSED: "success",
  LOST: "danger",
};

export default function LeadsList() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  /** What's typed in the search box; `query` follows it after a pause. */
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "">("");
  /** Bumped after a change to re-fetch the current page. */
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** What the dialog is showing, or null when closed. No lead means a blank "New lead" form. */
  const [dialog, setDialog] = useState<{ lead?: Lead; view?: boolean } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      setQuery((prev) => {
        if (prev !== next) setPage(1);
        return next;
      });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Identifies one request; the list is "fetching" until it matches what was last loaded.
  const requestKey = `${page}|${query}|${statusFilter}|${reloadKey}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const searching = searchInput.trim() !== query || requestKey !== loadedKey;

  useEffect(() => {
    let stale = false;
    async function load() {
      try {
        const params = new URLSearchParams({ page: String(page) });
        if (query) params.set("search", query);
        if (statusFilter) params.set("status", statusFilter);
        const res = await fetch(`/api/leads?${params}`);
        const data = await res.json();
        if (stale) return;
        if (!res.ok) throw new Error(data.error ?? "Could not load leads.");
        // Deleting the last lead on a page leaves it empty — step back.
        if (data.leads.length === 0 && page > 1) {
          setPage(Math.max(1, data.totalPages));
          return;
        }
        setLeads(data.leads);
        setTotal(data.total);
        setTotalPages(data.totalPages);
        setError(null);
      } catch (err) {
        if (!stale) setError(err instanceof Error ? err.message : "Could not load leads.");
      } finally {
        if (!stale) {
          setLoading(false);
          setLoadedKey(requestKey);
        }
      }
    }
    load();
    return () => {
      stale = true;
    };
  }, [page, query, statusFilter, requestKey]);

  // Leads captured from email arrive in the background; pick them up regularly.
  useEffect(() => {
    const interval = setInterval(() => setReloadKey((k) => k + 1), LIST_REFRESH_MS);
    return () => clearInterval(interval);
  }, []);

  async function handleDelete(lead: Lead) {
    if (!window.confirm(`Delete the lead "${lead.name}"? This can't be undone.`)) return;
    setDeletingId(lead.id);
    setError(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not delete this lead.");
        return;
      }
      setReloadKey((k) => k + 1);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return <div className="flex h-64 items-center justify-center">Loading leads...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Leads ({total})</CardTitle>
        <Button onClick={() => setDialog({})}>
          <Plus /> New Lead
        </Button>
      </CardHeader>

      <div className="flex flex-col gap-2 border-b border-border px-5 py-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          {searching ? (
            <Loader2
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground"
              aria-label="Searching"
            />
          ) : (
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          )}
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search name, company, email, phone, route or cargo…"
            aria-label="Search leads"
            className="pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as LeadStatus | "");
            setPage(1);
          }}
          aria-label="Filter by status"
          className="h-9 rounded-lg border border-border bg-card px-3 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">All statuses</option>
          {Object.entries(LEAD_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p role="alert" className="border-b border-border px-5 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      <div
        className={cn("overflow-x-auto transition-opacity", searching && "opacity-50")}
        aria-busy={searching}
      >
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th className="px-5 py-3 font-medium">Name</th>
              <th className="px-5 py-3 font-medium">Company</th>
              <th className="px-5 py-3 font-medium">Email</th>
              <th className="px-5 py-3 font-medium">Phone</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Source</th>
              <th className="px-5 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr
                key={lead.id}
                onClick={() => setDialog({ lead, view: true })}
                className="cursor-pointer border-b border-border last:border-0 hover:bg-muted/40"
              >
                <td className="px-5 py-3 font-medium text-foreground">
                  {/* A real button so keyboard users can open the lead; its click bubbles to the row. */}
                  <button type="button" className="text-left hover:underline">
                    {lead.name}
                  </button>
                </td>
                <td className="px-5 py-3">{lead.company || "-"}</td>
                <td className="px-5 py-3">{lead.email || "-"}</td>
                <td className="whitespace-nowrap px-5 py-3">{lead.phone || "-"}</td>
                <td className="px-5 py-3">
                  <Badge variant={STATUS_VARIANT[lead.status]}>{LEAD_STATUS_LABELS[lead.status]}</Badge>
                </td>
                <td className="px-5 py-3">
                  <Badge variant="outline">{LEAD_SOURCE_LABELS[lead.source]}</Badge>
                </td>
                <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setDialog({ lead })}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={deletingId === lead.id}
                      onClick={() => handleDelete(lead)}
                    >
                      {deletingId === lead.id ? "Deleting…" : "Delete"}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {leads.length === 0 && !error && (
        <p className="px-5 py-12 text-center text-sm text-muted-foreground">
          {query || statusFilter ? "No leads match your search." : "No leads yet."}
        </p>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-3 border-t border-border px-5 py-3 text-xs text-muted-foreground">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          Page {page} of {totalPages}
          <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}

      {dialog && (
        <LeadDialog
          lead={dialog.lead}
          startInView={dialog.view}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setReloadKey((k) => k + 1);
          }}
        />
      )}
    </Card>
  );
}
