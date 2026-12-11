import { Camera, Timer, Banknote, FileCheck2, PenLine, Stamp } from "lucide-react";
import { PageStats } from "@/components/shared/page-stats";
import { PodStatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { formatINR, formatDateTime, cn } from "@/lib/utils";
import { getPodRecords } from "@/lib/api/pod";
import { ErrorState } from "@/components/shared/error-state";

export default async function PodPage() {
  const { podRecords, stats: podStats, isError, errorMessage } = await getPodRecords();

  if (isError) {
    return <ErrorState message={errorMessage} />;
  }

  return (
    <div className="space-y-6">
        <PageStats
          stats={[
            {
              label: "Avg Days (Before)",
              value: `${podStats.avgDaysBefore} days`,
              icon: Timer,
              tone: "danger",
            },
            {
              label: "Avg Days (Now)",
              value: `${podStats.avgDaysAfter} days`,
              icon: FileCheck2,
              tone: "success",
            },
            {
              label: "Verified This Week",
              value: `${podStats.verifiedThisWeek}`,
              icon: Camera,
            },
            {
              label: "Cash Unlocked",
              value: formatINR(podStats.cashUnlocked),
              icon: Banknote,
              tone: "success",
            },
          ]}
        />

        <Card>
          <CardHeader>
            <div>
              <CardTitle>POD Verification Queue</CardTitle>
              <CardDescription>
                Driver uploads a photo → OCR reads fields → quality check → invoice auto-created
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {podRecords.map((p) => (
              <div
                key={p.id}
                className="flex flex-col gap-4 rounded-xl border border-border p-4 sm:flex-row sm:items-center"
              >
                <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-muted/60">
                  <Camera className="h-6 w-6 text-muted-foreground" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{p.customer}</p>
                    <PodStatusBadge status={p.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {p.route} · {p.shipmentRef} · Driver: {p.driver}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Delivered {formatDateTime(p.deliveredAt)}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-1.5 text-xs">
                      <PenLine
                        className={cn(
                          "h-3.5 w-3.5",
                          p.signaturePresent ? "text-success" : "text-danger"
                        )}
                      />
                      <span className={p.signaturePresent ? "text-success" : "text-danger"}>
                        Signature {p.signaturePresent ? "OK" : "missing"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <Stamp
                        className={cn(
                          "h-3.5 w-3.5",
                          p.stampPresent ? "text-success" : "text-danger"
                        )}
                      />
                      <span className={p.stampPresent ? "text-success" : "text-danger"}>
                        Stamp {p.stampPresent ? "OK" : "missing"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground">OCR confidence</span>
                      <div className="w-20">
                        <Progress
                          value={p.ocrConfidence}
                          indicatorClassName={
                            p.ocrConfidence < 60
                              ? "bg-danger"
                              : p.ocrConfidence < 85
                              ? "bg-warning"
                              : "bg-success"
                          }
                        />
                      </div>
                      <span className="font-semibold">{p.ocrConfidence}%</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <p className="text-sm font-bold text-foreground">
                    {formatINR(p.invoiceAmount)}
                  </p>
                  {p.status === "needs_retake" && (
                    <Button size="sm" variant="outline">
                      Request Retake
                    </Button>
                  )}
                  {p.status === "verified" && <Button size="sm">Create Invoice</Button>}
                  {p.status === "invoiced" && (
                    <Button size="sm" variant="secondary" disabled>
                      Invoice Sent
                    </Button>
                  )}
                  {(p.status === "awaiting_photo" || p.status === "processing_ocr") && (
                    <Button size="sm" variant="outline" disabled>
                      Waiting
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
  );
}
