"use client";

import { useEffect, useRef, useState } from "react";
import { Tag, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { GmailLabel } from "@/lib/gmail-types";

/**
 * Dropdown checklist to apply/remove custom labels on the currently open
 * thread — mirrors Gmail's label icon in the message toolbar. Each
 * checkbox click immediately calls the API (add or remove), same as
 * real Gmail (no separate "Apply" step).
 */
export function LabelPicker({
  threadId,
  currentLabelIds,
  allLabels,
  onChanged,
}: {
  threadId: string;
  currentLabelIds: string[];
  allLabels: GmailLabel[];
  onChanged: (newLabelIds: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const customLabels = allLabels.filter((l) => l.type === "user");

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  async function toggleLabel(labelId: string, applied: boolean) {
    setPending(labelId);
    try {
      const res = await fetch(`/api/gmail/threads/${threadId}/labels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          applied ? { removeLabelIds: [labelId] } : { addLabelIds: [labelId] }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.thread) {
        onChanged(data.thread.labelIds ?? []);
      }
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
      >
        <Tag className="h-3.5 w-3.5" />
        Labels
      </button>

      {open && (
        <div className="absolute left-0 top-full z-30 mt-1.5 w-56 overflow-hidden rounded-lg border border-border bg-card shadow-lg">
          <p className="border-b border-border px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Apply label
          </p>
          <div className="max-h-64 overflow-y-auto py-1">
            {customLabels.length === 0 && (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                No labels yet — create one from the sidebar.
              </p>
            )}
            {customLabels.map((label) => {
              const applied = currentLabelIds.includes(label.id);
              return (
                <button
                  key={label.id}
                  onClick={() => toggleLabel(label.id, applied)}
                  disabled={pending === label.id}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-muted"
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                      applied ? "border-transparent" : "border-border"
                    )}
                    style={applied ? { backgroundColor: label.color?.backgroundColor ?? "#999999" } : undefined}
                  >
                    {pending === label.id ? (
                      <Loader2 className="h-3 w-3 animate-spin text-white" />
                    ) : (
                      applied && <Check className="h-3 w-3 text-white" />
                    )}
                  </span>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: label.color?.backgroundColor ?? "#999999" }}
                  />
                  <span className="flex-1 truncate text-foreground">{label.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
