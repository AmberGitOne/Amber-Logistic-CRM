"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Mail,
  RefreshCw,
  Search,
  Unplug,
  Inbox as InboxIcon,
  Trash2,
  ArchiveRestore,
  Star,
  ArrowLeft,
} from "lucide-react";
import { TruckLoader } from "@/components/shared/truck-loader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { timeAgo, shortMailDate, cn } from "@/lib/utils";
import type {
  EmailThread,
  GmailStatus,
  EmailTag,
  EmailStatus as Status,
  BackendThread,
  GmailLabel,
} from "@/lib/gmail-types";
import { toEmailThread } from "@/lib/gmail-types";
import { ConnectGmailCard } from "@/components/inbox/connect-gmail-card";
import { EmailTagBadge, EmailStatusBadge, STATUS_LABELS, AiQuotationBadge } from "@/components/inbox/email-badges";
import { ThreadDetail } from "@/components/inbox/thread-detail";
import { ComposeDialog } from "@/components/inbox/compose-dialog";
import { MailFolderBar } from "@/components/inbox/mail-folder-bar";
import { MAIL_FOLDERS, threadInFolder, threadHasLabel, type FolderKey } from "@/config/mail-folders";

type TagFilter = "all" | EmailTag;
type StatusFilter = "all" | Status;


export function InboxView({
  initialStatus,
  initialThreads,
}: {
  initialStatus: GmailStatus;
  initialThreads: EmailThread[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [threads, setThreads] = useState(initialThreads);
  const [labels, setLabels] = useState<GmailLabel[]>([]);
  const [folder, setFolder] = useState<FolderKey>("inbox");
  const [selectedLabelId, setSelectedLabelId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [tagFilter, setTagFilter] = useState<TagFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [composing, setComposing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  useEffect(() => {
    if (!status.connected) return;
    fetch("/api/gmail/labels", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setLabels(data.labels ?? []));
  }, [status.connected]);

  // Guards against overlapping syncs (e.g. the 60s poll firing while a
  // manual click or the tab-focus sync is still in flight).
  const syncInFlight = useRef(false);

  const runSync = useCallback(
    async (opts: { showSpinner: boolean }) => {
      if (syncInFlight.current || !status.connected) return;
      syncInFlight.current = true;
      if (opts.showSpinner) setSyncing(true);
      try {
        await fetch("/api/gmail/sync", { method: "POST" });
        const res = await fetch("/api/gmail/threads", { cache: "no-store" });
        const data = await res.json();
        if (res.ok) {
          // Raw backend JSON uses UPPER_SNAKE_CASE enums (tag/status) — map
          // through the same converter the server-side initial load uses,
          // otherwise badge lookups below crash on an unrecognized key.
          const rawThreads = (data.threads ?? []) as BackendThread[];
          setThreads(rawThreads.map(toEmailThread));
          setLastSyncedAt(new Date());
        }
      } finally {
        syncInFlight.current = false;
        if (opts.showSpinner) setSyncing(false);
      }
    },
    [status.connected]
  );

  // Auto-sync like real Gmail: sync once shortly after the page loads
  // (the server-rendered initial threads can already be a little stale by
  // the time the client hydrates), poll every 60s while this page stays
  // open, and sync immediately whenever the user switches back to this
  // tab — all silent (no spinner) so new mail just appears.
  useEffect(() => {
    if (!status.connected) return;

    const initialTimer = setTimeout(() => runSync({ showSpinner: false }), 3_000);
    const interval = setInterval(() => runSync({ showSpinner: false }), 60_000);

    function onVisibilityChange() {
      if (document.visibilityState === "visible") runSync({ showSpinner: false });
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onVisibilityChange);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onVisibilityChange);
    };
  }, [status.connected, runSync]);

  const folderThreads = useMemo(
    () =>
      threads.filter((t) =>
        selectedLabelId ? threadHasLabel(t, selectedLabelId) : threadInFolder(t, folder)
      ),
    [threads, folder, selectedLabelId]
  );

  const filtered = useMemo(() => {
    return folderThreads.filter((t) => {
      if (tagFilter !== "all" && t.tag !== tagFilter) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const haystack = `${t.subject} ${t.fromName ?? ""} ${t.fromEmail} ${t.snippet}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [folderThreads, tagFilter, statusFilter, search]);

  const selected = filtered.find((t) => t.id === selectedId);

  const unansweredCount = threads.filter((t) => t.tag === "unanswered").length;
  const newCount = threads.filter((t) => t.tag === "new").length;
  const selectedLabel = selectedLabelId ? labels.find((l) => l.id === selectedLabelId) : undefined;
  const activeFolderMeta = selectedLabel
    ? { label: selectedLabel.name }
    : MAIL_FOLDERS.find((f) => f.key === folder)!;

  function handleSelectFolder(next: FolderKey) {
    setFolder(next);
    setSelectedLabelId(null);
    setSelectedId(undefined);
  }

  function handleSelectLabel(labelId: string) {
    setSelectedLabelId(labelId);
    setSelectedId(undefined);
  }

  async function handleSync() {
    await runSync({ showSpinner: true });
    router.refresh();
  }

  async function handleDisconnect() {
    if (!confirm("Disconnect this Gmail account? You can reconnect it anytime.")) return;
    await fetch("/api/gmail/disconnect", { method: "POST" });
    setStatus({ configured: status.configured, connected: false });
    setThreads([]);
  }

  function updateThreadLocal(id: string, patch: Partial<EmailThread>) {
    setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }

  function removeThreadLocal(id: string) {
    setThreads((prev) => prev.filter((t) => t.id !== id));
    setSelectedId((cur) => (cur === id ? undefined : cur));
  }

  // Tracks which thread + action (trash/untrash/delete) is currently
  // in-flight, so the exact button/icon that was clicked shows the truck
  // loader instead of a generic disabled state — mirrors Gmail greying out
  // just the row being acted on rather than the whole list.
  type PendingAction = "trash" | "untrash" | "delete";
  const [pendingAction, setPendingAction] = useState<{ id: string; action: PendingAction } | null>(null);

  function isPending(threadId: string, action: PendingAction) {
    return pendingAction?.id === threadId && pendingAction.action === action;
  }

  /**
   * Moves a thread to Trash — the trash-can icon shown on hover in every
   * folder except Trash itself. Shows the truck loader for the duration of
   * the request, then re-syncs with Gmail (instead of only trusting the
   * single-thread response) before clearing the loader, so the list is
   * guaranteed consistent with the real mailbox immediately — no more
   * waiting for the next 60s auto-sync to see the change reflected.
   */
  async function handleTrash(threadId: string, e?: MouseEvent) {
    e?.stopPropagation();
    setPendingAction({ id: threadId, action: "trash" });
    try {
      const res = await fetch(`/api/gmail/threads/${threadId}/trash`, { method: "POST" });
      if (res.ok) {
        setSelectedId((cur) => (cur === threadId ? undefined : cur));
      }
      await runSync({ showSpinner: false });
    } finally {
      setPendingAction(null);
    }
  }

  /** Restores a thread out of Trash — the "Move to Inbox" icon shown only while viewing the Trash folder. Re-syncs before the loader clears, same as handleTrash. */
  async function handleUntrash(threadId: string, e?: MouseEvent) {
    e?.stopPropagation();
    setPendingAction({ id: threadId, action: "untrash" });
    try {
      await fetch(`/api/gmail/threads/${threadId}/untrash`, { method: "POST" });
      await runSync({ showSpinner: false });
    } finally {
      setPendingAction(null);
    }
  }

  /** Permanently deletes a thread — "Delete forever", only shown while viewing Trash. Cannot be undone. Re-syncs before the loader clears, same as handleTrash. */
  async function handleDeleteForever(threadId: string, e?: MouseEvent) {
    e?.stopPropagation();
    if (!confirm("Delete this conversation forever? This cannot be undone.")) return;
    setPendingAction({ id: threadId, action: "delete" });
    try {
      const res = await fetch(`/api/gmail/threads/${threadId}`, { method: "DELETE" });
      if (res.ok) removeThreadLocal(threadId);
      await runSync({ showSpinner: false });
    } finally {
      setPendingAction(null);
    }
  }

  // Row checkboxes for Gmail-style bulk selection + bulk delete.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkTrashing, setBulkTrashing] = useState(false);
  const [starPending, setStarPending] = useState<string | null>(null);

  const allVisibleSelected = filtered.length > 0 && filtered.every((t) => selectedIds.has(t.id));

  function toggleSelectAll() {
    setSelectedIds(allVisibleSelected ? new Set() : new Set(filtered.map((t) => t.id)));
  }

  function toggleSelectOne(id: string, e?: MouseEvent) {
    e?.stopPropagation();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** Toggles the STARRED label on a thread — Gmail's star icon in the thread list. */
  async function handleToggleStar(threadId: string, starred: boolean, e?: MouseEvent) {
    e?.stopPropagation();
    setStarPending(threadId);
    const body = starred ? { removeLabelIds: ["STARRED"] } : { addLabelIds: ["STARRED"] };
    try {
      const res = await fetch(`/api/gmail/threads/${threadId}/labels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.thread) {
        updateThreadLocal(threadId, { labelIds: data.thread.labelIds ?? [] });
      }
    } finally {
      setStarPending(null);
    }
  }

  /** Trashes every checked row in one go, then a single resync (not one per row) before clearing the loader. */
  async function handleBulkTrash() {
    if (selectedIds.size === 0) return;
    setBulkTrashing(true);
    try {
      await Promise.all(
        Array.from(selectedIds).map((id) => fetch(`/api/gmail/threads/${id}/trash`, { method: "POST" }))
      );
      setSelectedIds(new Set());
      await runSync({ showSpinner: false });
    } finally {
      setBulkTrashing(false);
    }
  }

  if (!status.connected) {
    return <ConnectGmailCard status={status} />;
  }

  // Reading a thread takes over the full width (Gmail-style "open" view)
  // instead of a permanent side-by-side split, so the email body always
  // gets the entire page's width to breathe.
  if (selected) {
    return (
      <div className="flex h-[calc(100vh-14rem)] min-h-[420px] flex-col gap-2 sm:gap-3 lg:h-[calc(100vh-7.5rem)] lg:min-h-[600px]">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setSelectedId(undefined)}
          className="h-7 w-fit shrink-0 px-2 text-xs sm:h-9 sm:px-3 sm:text-sm"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {activeFolderMeta.label}
        </Button>
        <div className="min-h-0 flex-1">
          <ThreadDetail
            key={selected.id}
            thread={selected}
            allLabels={labels}
            isInTrash={folder === "trash"}
            trashPending={isPending(selected.id, "trash")}
            untrashPending={isPending(selected.id, "untrash")}
            deletePending={isPending(selected.id, "delete")}
            onUpdate={(patch) => updateThreadLocal(selected.id, patch)}
            onTrash={() => handleTrash(selected.id)}
            onUntrash={() => handleUntrash(selected.id)}
            onDeleteForever={() => handleDeleteForever(selected.id)}
          />
        </div>
        {composing && <ComposeDialog onClose={() => setComposing(false)} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header: mailbox address + sync status, full width */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-mod-tracking-soft">
            <Mail className="h-[18px] w-[18px] text-mod-tracking" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">{status.emailAddress}</p>
            <p className="text-xs text-muted-foreground">
              {newCount} new · {unansweredCount} unanswered
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {lastSyncedAt && !syncing && (
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              Synced {timeAgo(lastSyncedAt.toISOString())}
            </span>
          )}
          <Button size="sm" variant="outline" onClick={handleSync} disabled={syncing}>
            {syncing ? <TruckLoader size="xs" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {syncing ? "Syncing…" : "Sync"}
          </Button>
          <Button size="sm" variant="ghost" onClick={handleDisconnect}>
            <Unplug className="h-3.5 w-3.5" />
            Disconnect
          </Button>
        </div>
      </div>

      {/* Folder navigation + Compose, all on one horizontal line */}
      <MailFolderBar
        threads={threads}
        activeFolder={folder}
        selectedLabelId={selectedLabelId}
        labels={labels}
        onSelectFolder={handleSelectFolder}
        onSelectLabel={handleSelectLabel}
        onCompose={() => setComposing(true)}
        onLabelsChanged={setLabels}
      />

      {/* Thread list card — full page width */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search emails…"
              className="pl-8"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {(["all", "new", "unanswered"] as TagFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setTagFilter(f)}
              className={cn(
                "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize transition-colors",
                tagFilter === f
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted"
              )}
            >
              {f === "all" ? "All" : f}
            </button>
          ))}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="shrink-0 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground"
          >
            <option value="all">All statuses</option>
            {(Object.keys(STATUS_LABELS) as Status[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>

        {/* Selection toolbar: select-all checkbox, count, bulk delete */}
        <div className="flex items-center gap-3 border-b border-border bg-muted/30 px-4 py-2.5">
          <input
            type="checkbox"
            checked={allVisibleSelected}
            onChange={toggleSelectAll}
            className="h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-primary"
          />
          {selectedIds.size > 0 ? (
            <>
              <span className="text-xs font-medium text-foreground">{selectedIds.size} selected</span>
              <button
                onClick={handleBulkTrash}
                disabled={bulkTrashing}
                className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger-soft disabled:pointer-events-none disabled:opacity-60"
              >
                {bulkTrashing ? <TruckLoader size="xs" /> : <Trash2 className="h-3.5 w-3.5" />}
                Delete
              </button>
            </>
          ) : (
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {activeFolderMeta.label} · {filtered.length} conversation{filtered.length === 1 ? "" : "s"}
            </p>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-20 text-center text-sm text-muted-foreground">
            <InboxIcon className="h-8 w-8 opacity-40" />
            No emails in {activeFolderMeta.label.toLowerCase()}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((t) => {
              const starred = t.labelIds.includes("STARRED");
              return (
                <div
                  key={t.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedId(t.id)}
                  onKeyDown={(e) => e.key === "Enter" && setSelectedId(t.id)}
                  className={cn(
                    "group flex w-full cursor-pointer items-start gap-2.5 px-3 py-2.5 text-left transition-colors sm:items-center sm:gap-3 sm:px-4 sm:py-3",
                    "hover:bg-muted/50",
                    t.isUnread && "bg-accent/30",
                    selectedIds.has(t.id) && "bg-mod-tracking-soft/40"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(t.id)}
                    onClick={(e) => toggleSelectOne(t.id, e)}
                    onChange={() => {}}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-primary sm:mt-0"
                  />

                  <button
                    onClick={(e) => handleToggleStar(t.id, starred, e)}
                    disabled={starPending === t.id}
                    className="hidden shrink-0 text-muted-foreground hover:text-warning disabled:opacity-50 sm:block"
                    title={starred ? "Unstar" : "Star"}
                  >
                    <Star className={cn("h-4 w-4", starred && "fill-warning text-warning")} />
                  </button>

                  <Avatar name={t.fromName ?? t.fromEmail} size="sm" className="mt-0.5 shrink-0 sm:mt-0" />

                  {/* Mobile: name + subject stack as two full-width lines so
                      neither gets squeezed into a 2-3 character sliver.
                      Desktop (sm+): side-by-side columns, same as before. */}
                  <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3">
                    <div className="flex items-center justify-between gap-2 sm:min-w-0 sm:flex-[1.3] sm:justify-start">
                      <p
                        className={cn(
                          "truncate text-[13px] text-foreground sm:text-sm",
                          t.isUnread ? "font-bold" : "font-medium"
                        )}
                      >
                        {t.fromName ?? t.fromEmail}
                      </p>
                      {/* Date inline on mobile — the dedicated date/actions
                          column further down is desktop-only, since hover
                          actions don't apply on touch. */}
                      <span className="shrink-0 text-[11px] text-muted-foreground sm:hidden">
                        {shortMailDate(t.lastMessageAt)}
                      </span>
                    </div>

                    <div className="min-w-0 sm:flex-[2.5]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p
                          className={cn(
                            "truncate text-[13px] text-foreground sm:text-sm",
                            t.isUnread ? "font-semibold" : "font-normal"
                          )}
                        >
                          {t.subject}
                        </p>
                        <EmailTagBadge tag={t.tag} />
                        <AiQuotationBadge aiQuotation={t.aiQuotation} />
                        {t.customer && (
                          <Badge variant="outline" className="text-[10px]">
                            {t.customer.name}
                          </Badge>
                        )}
                      </div>
                      <p className="hidden truncate text-xs text-muted-foreground sm:block">{t.snippet}</p>
                    </div>
                  </div>

                  <div className="hidden shrink-0 sm:block">
                    <EmailStatusBadge status={t.status} />
                  </div>

                  {/* Date normally; swaps to hover actions (trash / restore /
                      delete-forever) on hover, same as Gmail. Desktop only —
                      mobile shows the date inline next to the sender name
                      (above) and always-visible tap targets (below) instead,
                      since hover doesn't apply on touch. */}
                  <div
                    className="hidden shrink-0 items-center justify-end sm:flex"
                    style={{ minWidth: "88px" }}
                  >
                    {isPending(t.id, "trash") || isPending(t.id, "untrash") || isPending(t.id, "delete") ? (
                      <TruckLoader size="xs" />
                    ) : (
                      <>
                        <span className="text-xs text-muted-foreground group-hover:hidden">
                          {shortMailDate(t.lastMessageAt)}
                        </span>
                        <div className="hidden items-center gap-1 group-hover:flex">
                          {folder === "trash" ? (
                            <>
                              <button
                                onClick={(e) => handleUntrash(t.id, e)}
                                disabled={!!pendingAction}
                                title="Move to Inbox"
                                className="rounded-full p-1 text-muted-foreground hover:bg-background hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                              >
                                <ArchiveRestore className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={(e) => handleDeleteForever(t.id, e)}
                                disabled={!!pendingAction}
                                title="Delete forever"
                                className="rounded-full p-1 text-muted-foreground hover:bg-background hover:text-danger disabled:pointer-events-none disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={(e) => handleTrash(t.id, e)}
                              disabled={!!pendingAction}
                              title="Delete"
                              className="rounded-full p-1 text-muted-foreground hover:bg-background hover:text-danger disabled:pointer-events-none disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Mobile-only action button — no hover on touch devices, so
                      this stays always-visible instead of appearing on
                      group-hover like the desktop column above. */}
                  <div className="mt-0.5 flex shrink-0 items-center sm:hidden">
                    {isPending(t.id, "trash") || isPending(t.id, "untrash") || isPending(t.id, "delete") ? (
                      <TruckLoader size="xs" />
                    ) : folder === "trash" ? (
                      <button
                        onClick={(e) => handleDeleteForever(t.id, e)}
                        disabled={!!pendingAction}
                        title="Delete forever"
                        className="rounded-full p-1.5 text-muted-foreground hover:bg-background hover:text-danger disabled:pointer-events-none disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        onClick={(e) => handleTrash(t.id, e)}
                        disabled={!!pendingAction}
                        title="Delete"
                        className="rounded-full p-1.5 text-muted-foreground hover:bg-background hover:text-danger disabled:pointer-events-none disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {composing && <ComposeDialog onClose={() => setComposing(false)} />}
    </div>
  );
}
