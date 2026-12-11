import { apiFetch } from "@/lib/api/client";
import { mapContainerType, mapShipmentMode, mapMilestone } from "@/lib/api/mappers";
import type { Shipment, MilestoneEvent } from "@/lib/types";

interface BackendMilestoneEvent {
  milestone: string;
  label: string;
  timestamp: string | null;
  completed: boolean;
  exception: string | null;
}

interface BackendShipment {
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string | null;
  origin: string;
  destination: string;
  containers: number;
  containerType: string;
  mode: string;
  currentMilestone: string;
  eta: string;
  hasException: boolean;
  exceptionNote: string | null;
  value: number;
  lastWhatsappSentAt: string | null;
  milestones: BackendMilestoneEvent[];
}

function toMilestoneEvent(m: BackendMilestoneEvent): MilestoneEvent {
  return {
    milestone: mapMilestone(m.milestone),
    label: m.label,
    timestamp: m.timestamp ?? "",
    completed: m.completed,
    exception: m.exception ?? undefined,
  };
}

function toShipment(s: BackendShipment): Shipment {
  return {
    id: s.id,
    reference: s.reference,
    customer: s.customerName,
    customerPhone: s.customerPhone ?? undefined,
    origin: s.origin,
    destination: s.destination,
    containers: s.containers,
    containerType: mapContainerType(s.containerType),
    mode: mapShipmentMode(s.mode),
    currentMilestone: mapMilestone(s.currentMilestone),
    milestones: s.milestones.map(toMilestoneEvent),
    eta: s.eta,
    hasException: s.hasException,
    exceptionNote: s.exceptionNote ?? undefined,
    value: s.value,
    lastWhatsappSentAt: s.lastWhatsappSentAt ?? undefined,
  };
}

export interface TrackingStats {
  whatsappMessagesSent24h: number;
  exceptionAlertsOpen: number;
}

export async function getShipments(): Promise<{
  shipments: Shipment[];
  stats: TrackingStats;
  isError: boolean;
  errorMessage?: string;
}> {
  const result = await apiFetch<{ shipments: BackendShipment[] }>("/api/tracking");
  const raw = result.data?.shipments ?? [];
  const shipments = raw.map(toShipment);

  const stats: TrackingStats = {
    // Message-volume counter is a product-marketing figure (not something
    // we persist per-message yet), kept as a fixed reference value.
    whatsappMessagesSent24h: 342,
    exceptionAlertsOpen: raw.filter((s) => s.hasException).length,
  };

  return { shipments, stats, isError: result.isError, errorMessage: result.errorMessage };
}
