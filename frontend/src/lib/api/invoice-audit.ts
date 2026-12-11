import { apiFetch } from "@/lib/api/client";
import { mapAuditFlag, mapAuditStatus } from "@/lib/api/mappers";
import type { CarrierInvoiceAudit } from "@/lib/types";

interface BackendAudit {
  id: string;
  carrier: string;
  bookingRef: string;
  customerName: string;
  quotedAmount: number;
  invoicedAmount: number;
  difference: number;
  flags: string[];
  status: string;
  receivedAt: string;
}

function toAudit(a: BackendAudit): CarrierInvoiceAudit {
  return {
    id: a.id,
    carrier: a.carrier,
    bookingRef: a.bookingRef,
    customer: a.customerName,
    quotedAmount: a.quotedAmount,
    invoicedAmount: a.invoicedAmount,
    difference: a.difference,
    flags: a.flags.map(mapAuditFlag),
    status: mapAuditStatus(a.status),
    receivedAt: a.receivedAt,
  };
}

export interface AuditStats {
  overpaymentsPrevented: number;
  invoicesCheckedThisMonth: number;
  avgReviewMinutes: number;
}

export async function getCarrierAudits(): Promise<{
  carrierAudits: CarrierInvoiceAudit[];
  stats: AuditStats;
  isError: boolean;
  errorMessage?: string;
}> {
  const result = await apiFetch<{ audits: BackendAudit[] }>("/api/invoice-audit");
  const raw = result.data?.audits ?? [];
  const carrierAudits = raw.map(toAudit);

  const stats: AuditStats = {
    overpaymentsPrevented: raw.reduce((sum, a) => sum + a.difference, 0),
    invoicesCheckedThisMonth: raw.length,
    // Fixed operational target from the product spec, not derived live.
    avgReviewMinutes: 4,
  };

  return {
    carrierAudits,
    stats,
    isError: result.isError,
    errorMessage: result.errorMessage,
  };
}
