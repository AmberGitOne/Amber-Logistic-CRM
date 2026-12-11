import { Check, AlertTriangle, Circle } from "lucide-react";
import { cn, formatDateTime } from "@/lib/utils";
import type { MilestoneEvent } from "@/lib/types";

export function MilestoneTimeline({ milestones }: { milestones: MilestoneEvent[] }) {
  return (
    <ol className="relative ml-3 space-y-5 border-l-2 border-border pl-6">
      {milestones.map((m) => (
        <li key={m.milestone} className="relative">
          <span
            className={cn(
              "absolute -left-[31px] flex h-5 w-5 items-center justify-center rounded-full ring-4 ring-card",
              m.exception
                ? "bg-warning text-white"
                : m.completed
                ? "bg-success text-white"
                : "bg-muted text-muted-foreground"
            )}
          >
            {m.exception ? (
              <AlertTriangle className="h-3 w-3" />
            ) : m.completed ? (
              <Check className="h-3 w-3" />
            ) : (
              <Circle className="h-2 w-2 fill-current" />
            )}
          </span>
          <div>
            <p
              className={cn(
                "text-sm font-medium",
                m.completed ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {m.label}
            </p>
            {m.timestamp && (
              <p className="text-xs text-muted-foreground">{formatDateTime(m.timestamp)}</p>
            )}
            {m.exception && (
              <p className="mt-1 text-xs font-medium text-warning">⚠ {m.exception}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
