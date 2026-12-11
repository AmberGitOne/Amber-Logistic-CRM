import { Timer, TrendingUp, AlertCircle, Container } from "lucide-react";
import { PageStats } from "@/components/shared/page-stats";
import { DetentionStatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatINR, formatDate } from "@/lib/utils";
import { getDetentionCases } from "@/lib/api/detention";
import { ErrorState } from "@/components/shared/error-state";

export default async function DetentionPage() {
  const { detentionCases, stats: detentionStats, isError, errorMessage } =
    await getDetentionCases();

  if (isError) {
    return <ErrorState message={errorMessage} />;
  }

  return (
    <div className="space-y-6">
        <PageStats
          stats={[
            {
              label: "Recovered This Month",
              value: formatINR(detentionStats.recoveredThisMonth),
              icon: TrendingUp,
              tone: "success",
            },
            {
              label: "At Risk Now",
              value: `${detentionStats.atRiskNow}`,
              icon: AlertCircle,
              tone: "warning",
            },
            {
              label: "Avg Alert Lead Time",
              value: `${detentionStats.avgAlertLeadHours}h`,
              icon: Timer,
            },
            {
              label: "Containers Tracked",
              value: `${detentionCases.length}`,
              icon: Container,
            },
          ]}
        />

        <Card>
          <CardHeader>
            <CardTitle>Container Free-Time Tracker</CardTitle>
            <CardDescription>
              Terms: Detention (outside port) / Demurrage (inside port) — both billed to
              us first, recovered from the customer
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {detentionCases.map((d) => {
              const overDays = Math.max(0, d.daysUsed - d.freeDays);
              const freeTimePct = Math.min(100, (d.freeDays / (d.freeDays + 3)) * 100);
              const usedPct = Math.min(100, (d.daysUsed / (d.freeDays + 3)) * 100);
              return (
                <div key={d.id} className="rounded-xl border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {d.containerNo}{" "}
                        <span className="font-normal text-muted-foreground">
                          · {d.shippingLine}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {d.customer} · {d.port}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Gate-in {formatDate(d.gateInDate)} · {d.freeDays} free days
                      </p>
                    </div>
                    <DetentionStatusBadge status={d.status} />
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Day 0</span>
                      <span>Free time: {d.freeDays} days</span>
                      <span>Day {d.daysUsed}</span>
                    </div>
                    <div className="relative mt-1 h-2.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="absolute inset-y-0 left-0 bg-success"
                        style={{ width: `${freeTimePct}%` }}
                      />
                      {overDays > 0 && (
                        <div
                          className="absolute inset-y-0 bg-danger"
                          style={{
                            left: `${freeTimePct}%`,
                            width: `${Math.max(0, usedPct - freeTimePct)}%`,
                          }}
                        />
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-4 text-xs">
                      <span className="text-muted-foreground">
                        Daily rate:{" "}
                        <strong className="text-foreground">{formatINR(d.dailyRate)}</strong>
                      </span>
                      {overDays > 0 && (
                        <span className="text-danger">{overDays} day(s) over free time</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="text-sm font-bold text-foreground">
                        Extra: {formatINR(d.extraCharge)}
                      </p>
                      {d.status === "alert_sent" && (
                        <Button size="sm">Log Charge & Notify</Button>
                      )}
                      {d.status === "charge_logged" && (
                        <Button size="sm" variant="outline">
                          Resend Approval Link
                        </Button>
                      )}
                      {d.status === "customer_approved" && (
                        <Button size="sm">Add to Invoice</Button>
                      )}
                      {d.status === "disputed" && (
                        <Button size="sm" variant="destructive">
                          Review Dispute
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
  );
}
