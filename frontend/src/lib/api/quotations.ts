import { apiFetch } from "@/lib/api/client";
import { mapChannel, mapContainerType, mapQuotationStatus } from "@/lib/api/mappers";
import type { QuotationEnquiry } from "@/lib/types";

interface BackendQuotation {
  id: string;
  enquiryRef: string;
  customerName: string;
  channel: string;
  origin: string;
  destination: string;
  containers: number;
  containerType: string;
  cargo: string;
  receivedAt: string;
  status: string;
  aiConfidence: number;
  baseRate: number;
  fuelSurcharge: number;
  portCharges: number;
  margin: number;
  totalQuote: number;
  respondTimeMinutes: number | null;
  competitorBeatUs: boolean;
  salesRep: string;
}

function toQuotationEnquiry(q: BackendQuotation): QuotationEnquiry {
  return {
    id: q.enquiryRef,
    dbId: q.id,
    customer: q.customerName,
    channel: mapChannel(q.channel),
    origin: q.origin,
    destination: q.destination,
    containers: q.containers,
    containerType: mapContainerType(q.containerType),
    cargo: q.cargo,
    receivedAt: q.receivedAt,
    status: mapQuotationStatus(q.status),
    aiConfidence: q.aiConfidence,
    baseRate: q.baseRate,
    fuelSurcharge: q.fuelSurcharge,
    portCharges: q.portCharges,
    margin: q.margin,
    totalQuote: q.totalQuote,
    respondTimeMinutes: q.respondTimeMinutes ?? undefined,
    competitorBeatUs: q.competitorBeatUs,
    salesRep: q.salesRep,
  };
}

export interface QuotationFunnel {
  totalEnquiries: number;
  aiDrafted: number;
  sentWithinSla: number;
  won: number;
  avgResponseMinutesBefore: number;
  avgResponseMinutesAfter: number;
}

export async function getQuotations(): Promise<{
  quotations: QuotationEnquiry[];
  funnel: QuotationFunnel;
  isError: boolean;
  errorMessage?: string;
}> {
  const result = await apiFetch<{ quotations: BackendQuotation[] }>("/api/quotations");
  const raw = result.data?.quotations ?? [];
  const quotations = raw.map(toQuotationEnquiry);

  const respondTimes = raw
    .map((q) => q.respondTimeMinutes)
    .filter((v): v is number => typeof v === "number");
  const avgResponseMinutesAfter = respondTimes.length
    ? Math.round(respondTimes.reduce((a, b) => a + b, 0) / respondTimes.length)
    : 0;

  const funnel: QuotationFunnel = {
    totalEnquiries: raw.length,
    aiDrafted: raw.filter((q) => q.status !== "LOST").length,
    sentWithinSla: raw.filter((q) => (q.respondTimeMinutes ?? 999) <= 15).length,
    won: raw.filter((q) => q.status === "WON").length,
    // "Before AI-CRM" baseline is a fixed industry reference point (manual
    // process takes 45 min - 2 days per the product spec), not derived from
    // live data.
    avgResponseMinutesBefore: 97,
    avgResponseMinutesAfter,
  };

  return { quotations, funnel, isError: result.isError, errorMessage: result.errorMessage };
}
