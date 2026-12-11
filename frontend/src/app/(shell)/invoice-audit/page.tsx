import { ShieldCheck, ShieldAlert, FileSearch, Clock3 } from "lucide-react";
import { PageStats } from "@/components/shared/page-stats";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatINR, formatDate } from "@/lib/utils";
import { getCarrierAudits } from "@/lib/api/invoice-audit";
import { ErrorState } from "@/components/shared/error-state";

const flagLabels: Record<string, string> = {
  handling: "Handling charge",
  detention: "Detention",
  port_fee: "Port fee",
  fx: "FX conversion",
  none: "No issues",
};

const statusVariant = {
  pending_review: "warning",
  approved: "success",
  disputed: "danger",
} as const;

export default async function InvoiceAuditPage() {
  const { carrierAudits, stats: auditStats, isError, errorMessage } = await getCarrierAudits();

  if (isError) {
    return <ErrorState message={errorMessage} />;
  }

  return (
    <div className="space-y-6">
        <PageStats
          stats={[
            {
              label: "Overpayments Prevented",
              value: formatINR(auditStats.overpaymentsPrevented),
              icon: ShieldCheck,
              tone: "success",
            },
            {
              label: "Invoices Checked (30d)",
              value: `${auditStats.invoicesCheckedThisMonth}`,
              icon: FileSearch,
            },
            {
              label: "Avg Review Time",
              value: `${auditStats.avgReviewMinutes} min`,
              icon: Clock3,
            },
            {
              label: "Pending Review",
              value: `${carrierAudits.filter((a) => a.status === "pending_review").length}`,
              icon: ShieldAlert,
              tone: "warning",
            },
          ]}
        />

        <Card>
          <CardHeader>
            <CardTitle>Quote vs Invoice Comparison</CardTitle>
            <CardDescription>
              AI reads the original quote and the carrier&apos;s final invoice, then flags
              differences by charge type
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-5 py-3 font-medium">Carrier / Booking</th>
                    <th className="px-5 py-3 font-medium">Customer</th>
                    <th className="px-5 py-3 font-medium">Quoted</th>
                    <th className="px-5 py-3 font-medium">Invoiced</th>
                    <th className="px-5 py-3 font-medium">Difference</th>
                    <th className="px-5 py-3 font-medium">Flags</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {carrierAudits.map((a) => (
                    <tr key={a.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                      <td className="px-5 py-3">
                        <p className="font-medium text-foreground">{a.carrier}</p>
                        <p className="text-xs text-muted-foreground">
                          {a.bookingRef} · {formatDate(a.receivedAt)}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted-foreground">{a.customer}</td>
                      <td className="px-5 py-3">{formatINR(a.quotedAmount)}</td>
                      <td className="px-5 py-3 font-medium">{formatINR(a.invoicedAmount)}</td>
                      <td className="px-5 py-3">
                        <span className={a.difference > 0 ? "font-bold text-danger" : "text-success"}>
                          {a.difference > 0 ? `+${formatINR(a.difference)}` : "₹0"}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {a.flags
                            .filter((f) => f !== "none")
                            .map((f) => (
                              <Badge key={f} variant="warning" className="text-[10px]">
                                {flagLabels[f]}
                              </Badge>
                            ))}
                          {a.flags.includes("none") && (
                            <Badge variant="success" className="text-[10px]">
                              Clean
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={statusVariant[a.status]} className="capitalize">
                          {a.status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-5 py-3">
                        {a.status === "pending_review" && (
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline">
                              Dispute
                            </Button>
                            <Button size="sm">Approve</Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
  );
}
