import * as React from "react";
import { ArrowUpRight, ArrowDownRight, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  change?: number; // positive or negative percent
  changeLabel?: string;
  accent?: string; // css var token e.g. "mod-quotation"
  invertChangeColor?: boolean; // for metrics where a drop is good (e.g. response time)
}

export function StatCard({
  label,
  value,
  icon: Icon,
  change,
  changeLabel = "vs last week",
  accent = "primary",
  invertChangeColor = false,
}: StatCardProps) {
  const isPositive = (change ?? 0) >= 0;
  const goodDirection = invertChangeColor ? !isPositive : isPositive;

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground truncate">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
            {value}
          </p>
        </div>
        <div
          className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg")}
          style={{
            backgroundColor: `var(--${accent}-soft, var(--accent))`,
          }}
        >
          <Icon className="h-5 w-5" style={{ color: `var(--${accent})` }} />
        </div>
      </div>
      {typeof change === "number" && (
        <div className="mt-3 flex items-center gap-1 text-xs">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold",
              goodDirection ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
            )}
          >
            {isPositive ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : (
              <ArrowDownRight className="h-3 w-3" />
            )}
            {Math.abs(change)}%
          </span>
          <span className="text-muted-foreground">{changeLabel}</span>
        </div>
      )}
    </Card>
  );
}
