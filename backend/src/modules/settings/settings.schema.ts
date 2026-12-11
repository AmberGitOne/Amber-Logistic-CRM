import { z } from "zod";

export const updateSettingsSchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(200).optional(),
  gstin: z.string().trim().max(32).optional().nullable(),
  primaryPort: z.string().trim().max(120).optional().nullable(),
  defaultMarginPercent: z.coerce.number().int().min(0).max(100).optional(),
  detentionAlertHours: z.coerce.number().int().min(1).max(168).optional(),
  churnAlertThresholdPercent: z.coerce.number().int().min(1).max(100).optional(),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
