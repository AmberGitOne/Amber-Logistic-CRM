import { apiFetch } from "@/lib/api/client";
import { mapDetentionStatus } from "@/lib/api/mappers";
import type { DetentionCase } from "@/lib/types";

interface BackendDetentionCase {
  id: string;
  containerNo: string;
  customerName: string;
  port: string;
  shippingLine: string;
  gateInDate: string;
  freeDays: number;
  freeTimeExpiresAt: string;
  daysUsed: number;
  dailyRate: number;
  extraCharge: number;
  status: string;
}

function toDetentionCase(d: BackendDetentionCase): DetentionCase {
  return {
    id: d.id,
    containerNo: d.containerNo,
    customer: d.customerName,
    port: d.port,
    shippingLine: d.shippingLine,
    gateInDate: d.gateInDate,
    freeDays: d.freeDays,
    freeTimeExpiresAt: d.freeTimeExpiresAt,
    daysUsed: d.daysUsed,
    dailyRate: d.dailyRate,
    extraCharge: d.extraCharge,
    status: mapDetentionStatus(d.status),
  };
}

export interface DetentionStats {
  recoveredThisMonth: number;
  atRiskNow: number;
  avgAlertLeadHours: number;
}

export async function getDetentionCases(): Promise<{
  detentionCases: DetentionCase[];
  stats: DetentionStats;
  isError: boolean;
  errorMessage?: string;
}> {
  const result = await apiFetch<{ detentionCases: BackendDetentionCase[] }>("/api/detention");
  const raw = result.data?.detentionCases ?? [];
  const detentionCases = raw.map(toDetentionCase);

  const stats: DetentionStats = {
    recoveredThisMonth: raw
      .filter((d) => d.status === "INVOICED" || d.status === "CUSTOMER_APPROVED")
      .reduce((sum, d) => sum + d.extraCharge, 0),
    atRiskNow: raw.filter((d) => d.status === "ALERT_SENT" || d.status === "CHARGE_LOGGED").length,
    // Fixed operational target from the product spec (alert fires ~24h
    // before free time ends), not derived from live data.
    avgAlertLeadHours: 24,
  };

  return {
    detentionCases,
    stats,
    isError: result.isError,
    errorMessage: result.errorMessage,
  };
}
