import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";

interface PageStat {
  label: string;
  value: string;
  icon: LucideIcon;
  tone?: "default" | "success" | "warning" | "danger";
}

const toneMap = {
  default: { bg: "var(--accent)", fg: "var(--accent-foreground)" },
  success: { bg: "var(--success-soft)", fg: "var(--success)" },
  warning: { bg: "var(--warning-soft)", fg: "var(--warning)" },
  danger: { bg: "var(--danger-soft)", fg: "var(--danger)" },
};

export function PageStats({ stats }: { stats: PageStat[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map((s) => {
        const Icon = s.icon;
        const tone = toneMap[s.tone ?? "default"];
        return (
          <Card key={s.label} className="p-4">
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: tone.bg }}
              >
                <Icon className="h-[18px] w-[18px]" style={{ color: tone.fg }} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-muted-foreground">
                  {s.label}
                </p>
                <p className="truncate text-lg font-bold text-foreground">{s.value}</p>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
