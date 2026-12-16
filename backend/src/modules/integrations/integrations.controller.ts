import type { Request, Response } from "express";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/config/prisma";
import { env } from "@/config/env";
import { HttpError } from "@/middleware/error-handler";
import {
  integrationTypeSchema,
  updateIntegrationSchema,
  configSchemaByType,
  type IntegrationType,
} from "@/modules/integrations/integrations.schema";

// Field names that look like secrets — masked on every GET response so the
// frontend never re-displays a saved API key/token in full. The PATCH
// endpoint still accepts the real value when the user wants to change it;
// re-submitting the masked placeholder is treated as "leave unchanged".
const SECRET_FIELD_NAMES = new Set([
  "accessToken",
  "apiKey",
  "webhookVerifyToken",
  "appSecret",
  "registrationPin",
]);
const MASK = "••••••••";

// Minimum fields required to be present before an integration can be
// switched to enabled: true — prevents silently "enabling" something with
// no credentials configured yet.
const REQUIRED_FIELDS_TO_ENABLE: Record<IntegrationType, string[]> = {
  WHATSAPP: ["phoneNumberId", "accessToken"],
  TALLY_ERP: ["apiEndpoint", "apiKey"],
  CARRIER_RATES: ["carrierName", "apiKey"],
  ESIGNATURE: ["provider", "apiKey"],
};

const ALL_TYPES: IntegrationType[] = ["WHATSAPP", "TALLY_ERP", "CARRIER_RATES", "ESIGNATURE"];

/** WhatsApp-only extras for the settings card: webhook URL and the Connect button's settings. */
function whatsappExtras() {
  return {
    webhookUrl: `${env.publicApiUrl}/api/whatsapp/webhook`,
    ...(env.isWhatsappSignupConfigured
      ? { embeddedSignup: { appId: env.metaAppId, configId: env.metaWhatsappConfigId } }
      : {}),
  };
}

/** An integration row as the settings page receives it (secrets masked). */
export function toIntegrationResponse(
  type: IntegrationType,
  row: { enabled: boolean; config: unknown; updatedAt: Date; connectedBy: string | null } | null | undefined
) {
  return {
    type,
    enabled: row?.enabled ?? false,
    config: maskConfig(row?.config ?? {}),
    updatedAt: row?.updatedAt ?? null,
    connectedBy: row?.connectedBy ?? null,
    ...(type === "WHATSAPP" ? whatsappExtras() : {}),
  };
}

function maskConfig(config: unknown): Record<string, unknown> {
  if (!config || typeof config !== "object") return {};
  const masked: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(config as Record<string, unknown>)) {
    masked[key] = SECRET_FIELD_NAMES.has(key) && typeof value === "string" && value
      ? MASK
      : value;
  }
  return masked;
}

/** GET /api/integrations — all 4 integration rows for this org (creating missing ones as disabled defaults). */
export async function listIntegrations(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;

  const existing = await prisma.integrationConfig.findMany({ where: { organizationId } });
  const byType = new Map(existing.map((i) => [i.type, i]));

  const integrations = ALL_TYPES.map((type) => toIntegrationResponse(type, byType.get(type)));

  res.json({ integrations });
}

/** PATCH /api/integrations/:type — update one integration's config and/or enabled flag (ADMIN / DEVELOPER_ADMIN only). */
export async function updateIntegration(req: Request, res: Response) {
  const { organizationId, role, username } = req.session!;

  if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
    throw new HttpError(403, "Only admins can update integration settings");
  }

  const typeParsed = integrationTypeSchema.safeParse(String(req.params.type).toUpperCase());
  if (!typeParsed.success) {
    throw new HttpError(400, "Unknown integration type");
  }
  const type = typeParsed.data;

  const bodyParsed = updateIntegrationSchema.safeParse(req.body);
  if (!bodyParsed.success) {
    throw new HttpError(400, bodyParsed.error.issues[0]?.message ?? "Invalid input");
  }

  const existing = await prisma.integrationConfig.findUnique({
    where: { organizationId_type: { organizationId, type } },
  });
  const existingConfig = (existing?.config as Record<string, unknown>) ?? {};

  // Merge incoming config over existing, ignoring masked placeholders so
  // re-saving the form (which shows "••••••••" for secrets) doesn't
  // overwrite the real stored value with the mask itself.
  const incomingConfig = bodyParsed.data.config ?? {};
  const mergedConfig: Record<string, unknown> = { ...existingConfig };
  for (const [key, value] of Object.entries(incomingConfig)) {
    if (value === MASK) continue;
    mergedConfig[key] = value;
  }

  const configSchema = configSchemaByType[type];
  const configParsed = configSchema.safeParse(mergedConfig);
  if (!configParsed.success) {
    throw new HttpError(400, configParsed.error.issues[0]?.message ?? "Invalid configuration");
  }

  const wantsEnabled = bodyParsed.data.enabled ?? existing?.enabled ?? false;
  if (wantsEnabled) {
    const required = REQUIRED_FIELDS_TO_ENABLE[type];
    const missing = required.filter((f) => !mergedConfig[f]);
    if (missing.length > 0) {
      throw new HttpError(
        400,
        `Fill in ${missing.join(", ")} before enabling this integration`
      );
    }
  }

  const updated = await prisma.integrationConfig.upsert({
    where: { organizationId_type: { organizationId, type } },
    update: {
      config: mergedConfig as Prisma.InputJsonValue,
      enabled: wantsEnabled,
      connectedBy: username,
    },
    create: {
      organizationId,
      type,
      config: mergedConfig as Prisma.InputJsonValue,
      enabled: wantsEnabled,
      connectedBy: username,
    },
  });

  res.json({ integration: toIntegrationResponse(type, updated) });
}
