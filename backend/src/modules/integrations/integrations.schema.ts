import { z } from "zod";

export const integrationTypeSchema = z.enum([
  "WHATSAPP",
  "TALLY_ERP",
  "CARRIER_RATES",
  "ESIGNATURE",
]);

// Each integration type has its own config shape. All fields are optional
// so the user can save partial progress (e.g. fill in the phone number ID
// before they have the access token ready) — "enabled" is validated
// separately to require the full set before a toggle can be turned on.
const whatsappConfigSchema = z.object({
  phoneNumberId: z.string().trim().max(64).optional(),
  businessAccountId: z.string().trim().max(64).optional(),
  accessToken: z.string().trim().max(2000).optional(),
  webhookVerifyToken: z.string().trim().max(200).optional(),
  appSecret: z.string().trim().max(200).optional(),
});

const tallyConfigSchema = z.object({
  apiEndpoint: z.string().trim().max(500).optional(),
  apiKey: z.string().trim().max(2000).optional(),
  syncFrequencyHours: z.coerce.number().int().min(1).max(168).optional(),
});

const carrierRatesConfigSchema = z.object({
  carrierName: z.string().trim().max(120).optional(),
  apiEndpoint: z.string().trim().max(500).optional(),
  apiKey: z.string().trim().max(2000).optional(),
});

const esignatureConfigSchema = z.object({
  provider: z.enum(["docusign", "adobe_sign", "zoho_sign", "other"]).optional(),
  accountId: z.string().trim().max(200).optional(),
  apiKey: z.string().trim().max(2000).optional(),
});

export const configSchemaByType = {
  WHATSAPP: whatsappConfigSchema,
  TALLY_ERP: tallyConfigSchema,
  CARRIER_RATES: carrierRatesConfigSchema,
  ESIGNATURE: esignatureConfigSchema,
} as const;

export const updateIntegrationSchema = z.object({
  enabled: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export type IntegrationType = z.infer<typeof integrationTypeSchema>;
export type UpdateIntegrationInput = z.infer<typeof updateIntegrationSchema>;
