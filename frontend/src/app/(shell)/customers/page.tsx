import { Users, AlertTriangle, TrendingDown, IndianRupee, PhoneCall } from "lucide-react";
import { PageStats } from "@/components/shared/page-stats";
import { ChurnRiskBadge } from "@/components/shared/status-badge";
import { VolumeSparkline } from "@/components/customers/volume-sparkline";
import { AccountHealthTable } from "@/components/customers/account-health-table";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { formatINR, formatDate } from "@/lib/utils";
import { getCustomers, mostCriticalCustomer } from "@/lib/api/customers";
import { ErrorState } from "@/components/shared/error-state";

export default async function CustomersPage() {
  const { customers, stats: churnStats, isError, errorMessage } = await getCustomers();
  const topRisk = mostCriticalCustomer(customers);

  if (isError) {
    return <ErrorState message={errorMessage} />;
  }

  return (
    <div className="space-y-6">
        <PageStats
          stats={[
            { label: "Total Accounts", value: `${customers.length}`, icon: Users },
            {
              label: "Critical / At Risk",
              value: `${churnStats.atRiskAccounts}`,
              icon: AlertTriangle,
              tone: "danger",
            },
            {
              label: "On Watch",
              value: `${churnStats.watchAccounts}`,
              icon: TrendingDown,
              tone: "warning",
            },
            {
              label: "Revenue at Risk",
              value: formatINR(churnStats.revenueAtRisk),
              icon: IndianRupee,
              tone: "danger",
            },
          ]}
        />

        {topRisk && topRisk.changePercent < 0 && (
          <Card className="border-l-4 border-danger">
            <CardContent className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Avatar name={topRisk.name} size="lg" />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{topRisk.name}</p>
                      <ChurnRiskBadge risk={topRisk.risk} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Owner: {topRisk.accountOwner} · Last contact{" "}
                      {formatDate(topRisk.lastContact)}
                    </p>
                    <p className="mt-2 text-sm text-foreground">
                      Shipments fell from <strong>{topRisk.baselineVolume}/week</strong> to{" "}
                      <strong className="text-danger">{topRisk.currentVolume}/week</strong>{" "}
                      ({topRisk.changePercent}%) — nobody noticed until the alert fired.
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <VolumeSparkline data={topRisk.weeklyVolumes} risk={topRisk.risk} />
                  <Button size="sm" variant="destructive">
                    <PhoneCall className="h-3.5 w-3.5" />
                    Call Customer Now
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <AccountHealthTable customers={customers} />
      </div>
  );
}
