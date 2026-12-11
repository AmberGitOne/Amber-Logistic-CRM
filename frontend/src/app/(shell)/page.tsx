import { FileText, Clock, Banknote, ShieldAlert } from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { ModuleGrid } from "@/components/dashboard/module-grid";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { WeeklyChart } from "@/components/dashboard/weekly-chart";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/utils";
import { getCurrentUser } from "@/lib/session";
import { getDashboard } from "@/lib/api/dashboard";
import { ErrorState } from "@/components/shared/error-state";

export default async function Home() {
  const [user, { kpis, churn, trend, activity, isError, errorMessage }] = await Promise.all([
    getCurrentUser(),
    getDashboard(),
  ]);

  const firstName = user?.fullName.split(" ")[0] ?? "there";
  const hasUrgentAccount = Boolean(churn.topRiskCustomer);

  if (isError) {
    return <ErrorState message={errorMessage} />;
  }

  return (
    <div className="space-y-6">
        {/* Hero banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b3d91] via-[#123a7a] to-[#0a1f44] p-6 text-white sm:p-8">
          <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-white/5 blur-2xl" />
          <div className="absolute bottom-0 right-24 h-40 w-40 rounded-full bg-blue-400/10 blur-2xl" />
          <div className="relative z-10 max-w-2xl">
            <Badge className="bg-white/15 text-white border-white/20">
              Good morning, {firstName}
            </Badge>
            <h2 className="mt-3 text-xl font-bold sm:text-2xl">
              We help you win more new shipments and stop existing customers
              quietly moving to competitors.
            </h2>
            <p className="mt-2 text-sm text-blue-100">
              {kpis.avgResponseMinutes} min average quote response ·{" "}
              {formatINR(kpis.overpaymentsPrevented)} overpayments prevented this month
              {hasUrgentAccount ? " · 1 account needs urgent attention" : ""}
            </p>
          </div>
        </div>

        {/* KPI row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Avg. Quote Response"
            value={`${kpis.avgResponseMinutes} min`}
            icon={Clock}
            accent="mod-quotation"
            invertChangeColor
          />
          <StatCard
            label="Cash Unlocked (POD)"
            value={formatINR(kpis.cashUnlocked)}
            icon={Banknote}
            accent="mod-pod"
          />
          <StatCard
            label="Detention Recovered"
            value={formatINR(kpis.detentionRecovered)}
            icon={ShieldAlert}
            accent="mod-detention"
          />
          <StatCard
            label="Quotes Won This Month"
            value={`${kpis.quotesWon}`}
            icon={FileText}
            accent="mod-audit"
          />
        </div>

        {/* Chart + Activity */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <WeeklyChart data={trend} />
          </div>
          <ActivityFeed items={activity} />
        </div>

        {/* Churn callout */}
        {churn.topRiskCustomer && (
          <Card className="border-l-4" style={{ borderLeftColor: "var(--mod-churn)" }}>
            <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  ⚠ Silent churn watch: {churn.criticalAccounts} account(s) critical,{" "}
                  {churn.watchAccounts} on watch
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {churn.topRiskCustomer.name} dropped from {churn.topRiskCustomer.baselineVolume}{" "}
                  to {churn.topRiskCustomer.currentVolume} shipments/week (
                  {churn.topRiskCustomer.changePercent}%) — revenue at risk:{" "}
                  {formatINR(churn.revenueAtRisk)}/mo
                </p>
              </div>
              <Badge variant="danger">Action required</Badge>
            </CardContent>
          </Card>
        )}

        {/* Module grid */}
        <div>
          <CardHeader className="px-0 pb-3 pt-0 border-none">
            <div>
              <CardTitle className="text-base">AI-CRM Modules</CardTitle>
              <CardDescription>
                Based on the six money problems logistics companies face
              </CardDescription>
            </div>
          </CardHeader>
          <ModuleGrid />
        </div>
      </div>
  );
}

