"use client";

import { useState } from "react";
import { Check, Loader2, MessageSquarePlus, CheckCircle2, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { EmailStatus } from "@/lib/gmail-types";

const STEPS: { key: EmailStatus; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "answered", label: "Answered" },
  { key: "quotation_sent", label: "Quotation Sent" },
  { key: "follow_up", label: "Follow-up" },
  { key: "deal_closed", label: "Deal Closed" },
];

const FINAL_STEP_KEY: EmailStatus = "deal_closed";

/**
 * Attractive clickable status progress bar replacing the old plain status
 * dropdown — Gmail-style "pipeline" of 5 steps (Open -> Answered ->
 * Quotation Sent -> Follow-up -> Deal Closed) a client can click any step
 * on to jump the thread straight to that status, plus a compact inline
 * comment box right underneath for an internal remark (replaces the old
 * separate "Internal remark" card). The final "Deal Closed" step gets a
 * trophy icon and a success-green treatment instead of a plain checkmark,
 * since it marks the whole enquiry as won rather than just another stage.
 */
export function StatusStepper({
  status,
  remark,
  onStatusChange,
  onRemarkSave,
}: {
  status: EmailStatus;
  remark: string;
  onStatusChange: (status: EmailStatus) => Promise<void> | void;
  onRemarkSave: (remark: string) => Promise<void> | void;
}) {
  const currentIndex = STEPS.findIndex((s) => s.key === status);
  const [updating, setUpdating] = useState<EmailStatus | null>(null);
  const [remarkValue, setRemarkValue] = useState(remark);
  const [remarkOpen, setRemarkOpen] = useState(Boolean(remark));
  const [savingRemark, setSavingRemark] = useState(false);
  const [remarkSaved, setRemarkSaved] = useState(false);

  async function handleStepClick(step: EmailStatus) {
    if (step === status || updating) return;
    setUpdating(step);
    try {
      await onStatusChange(step);
    } finally {
      setUpdating(null);
    }
  }

  async function handleSaveRemark() {
    setSavingRemark(true);
    try {
      await onRemarkSave(remarkValue);
      setRemarkSaved(true);
      setTimeout(() => setRemarkSaved(false), 2000);
    } finally {
      setSavingRemark(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
      {/* The 5-step pipeline bar — each step is clickable to jump the
          thread straight to that status, like a progress tracker. */}
      <div className="flex items-start">
        {STEPS.map((step, i) => {
          const done = i < currentIndex;
          const active = i === currentIndex;
          const isUpdating = updating === step.key;
          const isFinal = step.key === FINAL_STEP_KEY;
          return (
            <div key={step.key} className="flex min-w-0 flex-1 items-start last:flex-none">
              <button
                onClick={() => handleStepClick(step.key)}
                disabled={!!updating}
                className="group flex min-w-0 max-w-[64px] flex-col items-center gap-1.5 disabled:cursor-not-allowed sm:max-w-none"
                title={`Mark as ${step.label}`}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors sm:h-7 sm:w-7",
                    active
                      ? isFinal
                        ? "border-success bg-success text-white shadow-sm"
                        : "border-mod-tracking bg-mod-tracking text-white shadow-sm"
                      : done
                        ? "border-mod-tracking bg-mod-tracking-soft text-mod-tracking"
                        : isFinal
                          ? "border-success/40 bg-card text-success/70 group-hover:border-success"
                          : "border-border bg-card text-muted-foreground group-hover:border-mod-tracking/50"
                  )}
                >
                  {isUpdating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isFinal ? (
                    <Trophy className="h-3.5 w-3.5" />
                  ) : done || active ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    i + 1
                  )}
                </span>
                <span
                  className={cn(
                    "text-center text-[10px] font-medium leading-tight transition-colors sm:whitespace-nowrap sm:text-[11px]",
                    active
                      ? isFinal
                        ? "font-semibold text-success"
                        : "font-semibold text-mod-tracking"
                      : done
                        ? "text-foreground"
                        : isFinal
                          ? "text-success/70 group-hover:text-success"
                          : "text-muted-foreground group-hover:text-foreground"
                  )}
                >
                  {step.label}
                </span>
              </button>
              {i < STEPS.length - 1 && (
                <span
                  className={cn(
                    "mx-0.5 mt-3 h-0.5 min-w-[8px] flex-1 shrink rounded-full transition-colors sm:mx-1.5 sm:mt-3.5",
                    i < currentIndex ? "bg-mod-tracking" : "bg-border"
                  )}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Compact comment box — collapsed to a single "Add comment" link
          until there's something to show or the user opens it. */}
      {!remarkOpen ? (
        <button
          onClick={() => setRemarkOpen(true)}
          className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          Add comment
        </button>
      ) : (
        <div className="flex items-center gap-2 pt-1">
          <input
            value={remarkValue}
            onChange={(e) => setRemarkValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSaveRemark()}
            placeholder="Add a note for your team (not sent to the customer)…"
            className="h-8 flex-1 rounded-md border border-border bg-card px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {remarkSaved && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />}
          <Button size="sm" variant="outline" onClick={handleSaveRemark} disabled={savingRemark}>
            {savingRemark ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
          </Button>
        </div>
      )}
    </div>
  );
}
