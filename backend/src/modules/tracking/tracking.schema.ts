import { z } from "zod";

const containerTypeSchema = z.enum(["FT20", "FT40", "FT40_HC"]);
const shipmentModeSchema = z.enum(["SEA", "AIR", "ROAD"]);
const milestoneSchema = z.enum([
  "BOOKED",
  "PICKED_UP",
  "CUSTOMS_CLEARED",
  "VESSEL_DEPARTED",
  "IN_TRANSIT",
  "ARRIVED_PORT",
  "DELIVERED",
]);

/** Standard order the milestone timeline is built in for every new shipment. */
export const MILESTONE_ORDER = [
  "BOOKED",
  "PICKED_UP",
  "CUSTOMS_CLEARED",
  "VESSEL_DEPARTED",
  "IN_TRANSIT",
  "ARRIVED_PORT",
  "DELIVERED",
] as const;

export const MILESTONE_LABELS: Record<(typeof MILESTONE_ORDER)[number], string> = {
  BOOKED: "Shipment booked",
  PICKED_UP: "Container picked up from warehouse",
  CUSTOMS_CLEARED: "Customs clearance completed",
  VESSEL_DEPARTED: "Vessel departed origin port",
  IN_TRANSIT: "In transit",
  ARRIVED_PORT: "Arrived at destination port",
  DELIVERED: "Goods delivered to consignee",
};

// Very loose phone validation — accepts "+919876543210" or "919876543210"
// style WhatsApp numbers; the Cloud API itself validates the real number.
const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{8,15}$/, "Enter a valid WhatsApp number with country code, e.g. +919876543210");

/** Registering a new shipment / active order (the manual "Add Shipment" form). */
export const createShipmentInputSchema = z.object({
  reference: z.string().trim().min(1, "Reference is required").max(60),
  customerName: z.string().trim().min(1, "Customer name is required").max(160),
  customerPhone: phoneSchema.optional().or(z.literal("")),
  customerId: z.string().trim().optional().nullable(),
  origin: z.string().trim().min(1, "Origin is required").max(120),
  destination: z.string().trim().min(1, "Destination is required").max(120),
  containers: z.coerce.number().int().min(1, "At least 1 container/shipment").max(999),
  containerType: containerTypeSchema,
  mode: shipmentModeSchema.default("SEA"),
  eta: z.coerce.date(),
  value: z.coerce.number().int().min(0).default(0),
});

/** Editing an existing shipment's basic details (e.g. fixing the WhatsApp number). */
export const updateShipmentInputSchema = createShipmentInputSchema.partial();

/**
 * Advancing a shipment's milestone — marks every milestone up to and
 * including the chosen one as completed (with the given timestamp, default
 * now) and leaves later ones pending, mirroring how a real freight timeline
 * only ever moves forward. `exception`/`exceptionNote` let staff flag a
 * delay at the same time (e.g. "Customs clearance completed" with a note).
 */
export const advanceMilestoneInputSchema = z.object({
  milestone: milestoneSchema,
  timestamp: z.coerce.date().optional(),
  exceptionNote: z.string().trim().max(500).optional().nullable(),
});

export type CreateShipmentInput = z.infer<typeof createShipmentInputSchema>;
export type UpdateShipmentInput = z.infer<typeof updateShipmentInputSchema>;
export type AdvanceMilestoneInput = z.infer<typeof advanceMilestoneInputSchema>;
