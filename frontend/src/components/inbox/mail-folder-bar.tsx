"use client";

import { useEffect, useRef, useState } from "react";
import { PenSquare, FolderOpen, Plus, Pencil, Trash2, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { TruckLoader } from "@/components/shared/truck-loader";
import { MAIL_FOLDERS, countInFolder, type FolderKey } from "@/config/mail-folders";
import type { EmailThread, GmailLabel } from "@/lib/gmail-types";
import { LabelDialog } from "@/components/inbox/label-dialog";

/**
 * Horizontal, single-line Gmail-style navigation: folder pills (Inbox,
 * Sent, Starred, Spam, Trash, Archive, All Mail) with live counts, a
 * "Folders & labels" dropdown for custom label management + filtering,
 * and the Compose button — all in one row above the thread list, instead
 * of a left-hand sidebar, so the thread list/reading pane below gets the
 * full page width.
 */
export function MailFolderBar({
  threads,
  activeFolder,
  selectedLabelId,
  labels,
  onSelectFolder,
  onSelectLabel,
  onCompose,
  onLabelsChanged,
}: {
  threads: EmailThread[];
  activeFolder: FolderKey;
  selectedLabelId: string | null;
  labels: GmailLabel[];
  onSelectFolder: (folder: FolderKey) => void;
  onSelectLabel: (labelId: string) => void;
  onCompose: () => void;
  onLabelsChanged: (labels: GmailLabel[]) => void;
}) {
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingLabel, setEditingLabel] = useState<GmailLabel | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const customLabels = labels.filter((l) => l.type === "user");

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setLabelsOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function upsertLabel(label: GmailLabel) {
    const exists = labels.some((l) => l.id === label.id);
    onLabelsChanged(exists ? labels.map((l) => (l.id === label.id ? label : l)) : [...labels, label]);
  }

  async function handleDelete(label: GmailLabel) {
    if (!confirm(`Delete the label "${label.name}"? This removes it from Gmail entirely.`)) return;
    setDeletingId(label.id);
    try {
      const res = await fetch(`/api/gmail/labels/${label.id}`, { method: "DELETE" });
      if (res.ok) {
        onLabelsChanged(labels.filter((l) => l.id !== label.id));
        if (selectedLabelId === label.id) onSelectFolder("inbox");
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    // IMPORTANT: this container must NOT set overflow-x without also being
    // explicitly fine with overflow-y — per the CSS spec, setting one axis
    // to something other than "visible" forces the other axis to compute as
    // "auto" too, which was silently clipping the absolutely-positioned
    // "Folders & labels" dropdown panel below (it looked like the button
    // "didn't work" because the opened panel was invisible/cut off).
    <div className="flex flex-wrap items-center gap-2">
      {MAIL_FOLDERS.map((folder) => {
        const Icon = folder.icon;
        const active = !selectedLabelId && activeFolder === folder.key;
        const count = countInFolder(threads, folder.key);
        return (
          <button
            key={folder.key}
            onClick={() => onSelectFolder(folder.key)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
              active
                ? "border-mod-tracking bg-mod-tracking-soft text-mod-tracking"
                : "border-border bg-card text-foreground hover:bg-muted"
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            {folder.label}
            {count > 0 && (
              <span
                className={cn(
                  "flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold",
                  active ? "bg-mod-tracking text-white" : "bg-muted text-muted-foreground"
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}

      {/* Folders & labels dropdown: custom label filtering + create/edit/delete */}
      <div className="relative shrink-0" ref={ref}>
        <button
          onClick={() => setLabelsOpen((v) => !v)}
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
            selectedLabelId
              ? "border-mod-tracking bg-mod-tracking-soft text-mod-tracking"
              : "border-border bg-card text-foreground hover:bg-muted"
          )}
        >
          <FolderOpen className="h-3.5 w-3.5" />
          {selectedLabelId ? labels.find((l) => l.id === selectedLabelId)?.name ?? "Labels" : "Folders & labels"}
          {customLabels.length > 0 && !selectedLabelId && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-muted px-1 text-[10px] font-semibold text-muted-foreground">
              {customLabels.length}
            </span>
          )}
          <ChevronDown className="h-3 w-3" />
        </button>

        {labelsOpen && (
          <div className="absolute left-0 top-full z-30 mt-1.5 w-64 overflow-hidden rounded-lg border border-border bg-card shadow-lg">
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Labels</p>
              <button
                onClick={() => setCreating(true)}
                className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                title="Create new label"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto py-1">
              {customLabels.length === 0 && (
                <p className="px-3 py-3 text-xs text-muted-foreground">No labels yet — create one above.</p>
              )}
              {customLabels.map((label) => {
                const active = selectedLabelId === label.id;
                return (
                  <div
                    key={label.id}
                    className={cn(
                      "group flex w-full items-center gap-2 px-3 py-1.5 text-sm transition-colors",
                      active ? "bg-mod-tracking-soft font-semibold text-mod-tracking" : "text-foreground hover:bg-muted"
                    )}
                  >
                    <button
                      onClick={() => {
                        onSelectLabel(label.id);
                        setLabelsOpen(false);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: label.color?.backgroundColor ?? "#999999" }}
                      />
                      <span className="flex-1 truncate">{label.name}</span>
                      {!!label.threadsUnread && (
                        <span className="shrink-0 text-xs text-muted-foreground">{label.threadsUnread}</span>
                      )}
                    </button>
                    <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                      <button
                        onClick={() => setEditingLabel(label)}
                        className="rounded p-1 hover:bg-background"
                        title="Edit label"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => handleDelete(label)}
                        disabled={deletingId === label.id}
                        className="rounded p-1 hover:bg-background disabled:pointer-events-none"
                        title="Delete label"
                      >
                        {deletingId === label.id ? <TruckLoader size="xs" /> : <Trash2 className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <button
        onClick={onCompose}
        className="ml-auto flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
      >
        <PenSquare className="h-4 w-4" />
        Compose
      </button>

      {creating && <LabelDialog onClose={() => setCreating(false)} onSaved={upsertLabel} />}
      {editingLabel && (
        <LabelDialog label={editingLabel} onClose={() => setEditingLabel(null)} onSaved={upsertLabel} />
      )}
    </div>
  );
}
