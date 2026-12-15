import { z } from "zod";

const containerTypeSchema = z.enum(["FT20", "FT40", "FT40_HC"]);
const shipmentModeSchema = z.enum(["SEA", "AIR", "ROAD"]);
const leadStatusSchema = z.enum(["NEW", "CONTACTED", "QUOTATION_SENT", "FOLLOW_UP", "DEAL_CLOSED", "LOST"]);
const leadSourceSchema = z.enum(["EMAIL", "MANUAL"]);

/** Create a new lead. */
export const createLeadInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(160),
  company: z.string().trim().max(160).optional().nullable(),
  email: z.string().trim().email("Invalid email").max(160).optional().nullable(),
  phone: z.string().trim().max(60).optional().nullable(),
  origin: z.string().trim().max(120).optional().nullable(),
  destination: z.string().trim().max(120).optional().nullable(),
  containers: z.coerce.number().int().min(1).max(999).optional().nullable(),
  containerType: containerTypeSchema.optional().nullable(),
  mode: shipmentModeSchema.optional().nullable(),
  cargo: z.string().trim().max(200).optional().nullable(),
  incoterms: z.string().trim().max(60).optional().nullable(),
  targetShipmentDate: z.coerce.date().optional().nullable(),
  value: z.coerce.number().int().min(0).max(2_147_483_647).optional().nullable(),
  status: leadStatusSchema.default("NEW"),
  notes: z.string().trim().max(2000).optional().nullable(),
});

/**
 * Update an existing lead. `status` is redeclared without its default, since
 * Zod applies defaults even to partial fields — an update that omits status
 * would otherwise reset the lead to NEW.
 */
export const updateLeadInputSchema = createLeadInputSchema.extend({ status: leadStatusSchema }).partial();

/** Query params for listing leads. */
export const listLeadsInputSchema = z.object({
  status: leadStatusSchema.optional(),
  source: leadSourceSchema.optional(),
  search: z.string().trim().max(200).optional().nullable(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type CreateLeadInput = z.infer<typeof createLeadInputSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadInputSchema>;
export type ListLeadsInput = z.infer<typeof listLeadsInputSchema>;