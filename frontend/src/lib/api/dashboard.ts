import { apiFetch } from "@/lib/api/client";
import { mapActivityType } from "@/lib/api/mappers";
import type { ActivityItem, KpiTrendPoint } from "@/lib/types";

interface BackendActivityItem {
  id: string;
  type: string;
  message: string;
  actor: string | null;
  timestamp: string;
}

interface DashboardResponse {
  kpis: {
    avgResponseMinutes: number;
    cashUnlocked: number;
    detentionRecovered: number;
    quotesWon: number;
    overpaymentsPrevented: number;
  };
  churn: {
    criticalAccounts: number;
    watchAccounts: number;
    revenueAtRisk: number;
    topRiskCustomer: {
      name: string;
      baselineVolume: number;
      currentVolume: number;
      changePercent: number;
      monthlyRevenue: number;
    } | null;
  };
  trend: KpiTrendPoint[];
  activity: BackendActivityItem[];
}

function toActivityItem(a: BackendActivityItem): ActivityItem {
  return {
    id: a.id,
    type: mapActivityType(a.type),
    message: a.message,
    timestamp: a.timestamp,
    actor: a.actor ?? undefined,
  };
}

export async function getDashboard() {
  const result = await apiFetch<DashboardResponse>("/api/dashboard");
  const data = result.data;

  return {
    kpis: data?.kpis ?? {
      avgResponseMinutes: 0,
      cashUnlocked: 0,
      detentionRecovered: 0,
      quotesWon: 0,
      overpaymentsPrevented: 0,
    },
    churn: data?.churn ?? {
      criticalAccounts: 0,
      watchAccounts: 0,
      revenueAtRisk: 0,
      topRiskCustomer: null,
    },
    trend: data?.trend ?? [],
    activity: (data?.activity ?? []).map(toActivityItem),
    isError: result.isError,
    errorMessage: result.errorMessage,
  };
}
