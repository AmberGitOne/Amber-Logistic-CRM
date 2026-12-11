import { z } from "zod";

const containerTypeSchema = z.enum(["FT20", "FT40", "FT40_HC"]);
const shipmentModeSchema = z.enum(["SEA", "AIR", "ROAD"]);

/**
 * One pricing rule used by both manual quote building and the AI
 * email-to-quote pipeline. `origin`/`destination` use "ANY" as a
 * wildcard/catch-all so an org can seed one default row before filling in
 * lane-specific pricing.
 */
export const rateCardInputSchema = z.object({
  origin: z.string().trim().min(1, "Origin is required").max(120),
  destination: z.string().trim().min(1, "Destination is required").max(120),
  mode: shipmentModeSchema.default("SEA"),
  containerType: containerTypeSchema.optional().nullable(),
  carrier: z.string().trim().max(120).optional().nullable(),

  baseRate: z.coerce.number().int().min(0, "Base rate must be positive"),
  fuelSurchargePercent: z.coerce.number().int().min(0).max(100).default(10),
  portCharges: z.coerce.number().int().min(0).default(0),
  marginPercent: z.coerce.number().int().min(0).max(100).default(12),
  currency: z.string().trim().min(1).max(10).default("INR"),

  minUnits: z.coerce.number().int().min(0).optional().nullable(),
  maxUnits: z.coerce.number().int().min(0).optional().nullable(),

  transitDays: z.coerce.number().int().min(0).max(365).optional().nullable(),
  validFrom: z.coerce.date().optional().nullable(),
  validTo: z.coerce.date().optional().nullable(),

  isActive: z.boolean().default(true),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const updateRateCardInputSchema = rateCardInputSchema.partial();

export type RateCardInput = z.infer<typeof rateCardInputSchema>;
export type UpdateRateCardInput = z.infer<typeof updateRateCardInputSchema>;
