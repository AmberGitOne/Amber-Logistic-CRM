import { apiFetch } from "@/lib/api/client";
import { mapPodStatus } from "@/lib/api/mappers";
import type { PodRecord } from "@/lib/types";

interface BackendPodRecord {
  id: string;
  shipmentRef: string;
  customerName: string;
  driver: string;
  route: string;
  deliveredAt: string;
  status: string;
  ocrConfidence: number;
  signaturePresent: boolean;
  stampPresent: boolean;
  invoiceAmount: number;
  daysToInvoice: number;
  photoUrl: string | null;
}

function toPodRecord(p: BackendPodRecord): PodRecord {
  return {
    id: p.id,
    shipmentRef: p.shipmentRef,
    customer: p.customerName,
    driver: p.driver,
    route: p.route,
    deliveredAt: p.deliveredAt,
    status: mapPodStatus(p.status),
    ocrConfidence: p.ocrConfidence,
    signaturePresent: p.signaturePresent,
    stampPresent: p.stampPresent,
    invoiceAmount: p.invoiceAmount,
    daysToInvoice: p.daysToInvoice,
    photoUrl: p.photoUrl ?? undefined,
  };
}

export interface PodStats {
  avgDaysBefore: number;
  avgDaysAfter: number;
  verifiedThisWeek: number;
  pendingRetake: number;
  cashUnlocked: number;
}

export async function getPodRecords(): Promise<{
  podRecords: PodRecord[];
  stats: PodStats;
  isError: boolean;
  errorMessage?: string;
}> {
  const result = await apiFetch<{ podRecords: BackendPodRecord[] }>("/api/pod");
  const raw = result.data?.podRecords ?? [];
  const podRecords = raw.map(toPodRecord);

  const invoicedDays = raw
    .filter((p) => p.status === "INVOICED")
    .map((p) => p.daysToInvoice);
  const avgDaysAfter = invoicedDays.length
    ? Math.round((invoicedDays.reduce((a, b) => a + b, 0) / invoicedDays.length) * 10) / 10
    : 0;

  const stats: PodStats = {
    // "Before" is the fixed industry baseline from the product spec
    // (signed paper used to take 10-25 days to reach the office).
    avgDaysBefore: 17,
    avgDaysAfter,
    verifiedThisWeek: raw.filter((p) => p.status === "VERIFIED" || p.status === "INVOICED").length,
    pendingRetake: raw.filter((p) => p.status === "NEEDS_RETAKE").length,
    cashUnlocked: raw
      .filter((p) => p.status === "INVOICED")
      .reduce((sum, p) => sum + p.invoiceAmount, 0),
  };

  return { podRecords, stats, isError: result.isError, errorMessage: result.errorMessage };
}
