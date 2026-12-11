import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ChurnRiskBadge } from "@/components/shared/status-badge";
import { VolumeSparkline } from "@/components/customers/volume-sparkline";
import { formatINR, cn } from "@/lib/utils";
import type { Customer } from "@/lib/types";

export function AccountHealthTable({ customers }: { customers: Customer[] }) {
  const sorted = [...customers].sort((a, b) => a.changePercent - b.changePercent);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Account Health — Weekly Volume Tracking</CardTitle>
        <CardDescription>
          Sorted by biggest decline first — threshold alert at 20-30% drop
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-5 py-3 font-medium">Customer</th>
                <th className="px-5 py-3 font-medium">Owner</th>
                <th className="px-5 py-3 font-medium">4-Week Trend</th>
                <th className="px-5 py-3 font-medium">Change</th>
                <th className="px-5 py-3 font-medium">Monthly Revenue</th>
                <th className="px-5 py-3 font-medium">Risk</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((c) => (
                <tr key={c.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={c.name} size="sm" />
                      <div>
                        <p className="font-medium text-foreground">{c.name}</p>
                        <p className="text-[11px] text-muted-foreground capitalize">
                          {c.tier.replace("_", " ")}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs text-muted-foreground">{c.accountOwner}</td>
                  <td className="px-5 py-3">
                    <VolumeSparkline data={c.weeklyVolumes} risk={c.risk} />
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={cn(
                        "font-semibold",
                        c.changePercent < 0 ? "text-danger" : "text-success"
                      )}
                    >
                      {c.changePercent > 0 ? "+" : ""}
                      {c.changePercent}%
                    </span>
                  </td>
                  <td className="px-5 py-3 font-medium">{formatINR(c.monthlyRevenue)}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <ChurnRiskBadge risk={c.risk} />
                      {c.openComplaints > 0 && (
                        <Badge variant="outline" className="text-[10px]">
                          {c.openComplaints} complaint{c.openComplaints > 1 ? "s" : ""}
                        </Badge>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
