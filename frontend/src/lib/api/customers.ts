import { apiFetch } from "@/lib/api/client";
import { mapChurnRisk, mapCustomerTier } from "@/lib/api/mappers";
import type { Customer, WeeklyVolume } from "@/lib/types";

interface BackendWeeklyVolume {
  week: string;
  shipments: number;
}

interface BackendCustomer {
  id: string;
  name: string;
  tier: string;
  accountOwner: string;
  baselineVolume: number;
  currentVolume: number;
  changePercent: number;
  risk: string;
  lastContact: string;
  monthlyRevenue: number;
  openComplaints: number;
  weeklyVolumes: BackendWeeklyVolume[];
}

function toWeeklyVolume(w: BackendWeeklyVolume): WeeklyVolume {
  return { week: w.week, shipments: w.shipments };
}

function toCustomer(c: BackendCustomer): Customer {
  return {
    id: c.id,
    name: c.name,
    logoSeed: c.id,
    tier: mapCustomerTier(c.tier),
    accountOwner: c.accountOwner,
    weeklyVolumes: c.weeklyVolumes.map(toWeeklyVolume),
    baselineVolume: c.baselineVolume,
    currentVolume: c.currentVolume,
    changePercent: c.changePercent,
    risk: mapChurnRisk(c.risk),
    lastContact: c.lastContact,
    monthlyRevenue: c.monthlyRevenue,
    openComplaints: c.openComplaints,
  };
}

export interface ChurnStats {
  atRiskAccounts: number;
  watchAccounts: number;
  revenueAtRisk: number;
}

export async function getCustomers(): Promise<{
  customers: Customer[];
  stats: ChurnStats;
  isError: boolean;
  errorMessage?: string;
}> {
  const result = await apiFetch<{ customers: BackendCustomer[] }>("/api/customers");
  const raw = result.data?.customers ?? [];
  const customers = raw.map(toCustomer);

  const atRisk = raw.filter((c) => c.risk === "CRITICAL" || c.risk === "AT_RISK");
  const stats: ChurnStats = {
    atRiskAccounts: atRisk.length,
    watchAccounts: raw.filter((c) => c.risk === "WATCH").length,
    revenueAtRisk: atRisk.reduce((sum, c) => sum + c.monthlyRevenue, 0),
  };

  return { customers, stats, isError: result.isError, errorMessage: result.errorMessage };
}

/** The most urgent account to feature in a dashboard/page callout. */
export function mostCriticalCustomer(customers: Customer[]): Customer | undefined {
  return [...customers].sort((a, b) => a.changePercent - b.changePercent)[0];
}
