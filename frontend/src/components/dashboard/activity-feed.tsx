import {
  FileText,
  Truck,
  Timer,
  ShieldCheck,
  MessageCircle,
  TrendingDown,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { timeAgo } from "@/lib/utils";
import type { ActivityItem } from "@/lib/types";

const iconMap = {
  quotation: { icon: FileText, color: "mod-quotation" },
  pod: { icon: Truck, color: "mod-pod" },
  detention: { icon: Timer, color: "mod-detention" },
  audit: { icon: ShieldCheck, color: "mod-audit" },
  tracking: { icon: MessageCircle, color: "mod-tracking" },
  churn: { icon: TrendingDown, color: "mod-churn" },
} as const;

export function ActivityFeed({ items }: { items: ActivityItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Live Activity</CardTitle>
        <span className="text-xs text-muted-foreground">Last 24 hours</span>
      </CardHeader>
      <CardContent className="p-0">
        <ul className="divide-y divide-border">
          {items.map((item) => {
            const conf = iconMap[item.type];
            const Icon = conf.icon;
            return (
              <li key={item.id} className="flex items-start gap-3 px-5 py-3.5">
                <div
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: `var(--${conf.color}-soft)` }}
                >
                  <Icon className="h-4 w-4" style={{ color: `var(--${conf.color})` }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground leading-snug">{item.message}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {item.actor} · {timeAgo(item.timestamp)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
