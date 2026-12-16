import { randomBytes, randomInt } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/config/prisma";
import { env } from "@/config/env";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";
import { toIntegrationResponse } from "@/modules/integrations/integrations.controller";
import { GRAPH_API, getWhatsappConfig, type WhatsappIntegrationConfig } from "@/modules/whatsapp/whatsapp.config";

/** Calls the Graph API, turning Meta's error JSON into a readable message. */
async function graph<T>(
  path: string,
  options: { method?: "GET" | "POST" | "DELETE"; token?: string; body?: unknown } = {}
): Promise<T> {
  const res = await fetch(`${GRAPH_API}${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) {
    throw new Error(data.error?.message ?? `Meta returned HTTP ${res.status}`);
  }
  return data;
}

const connectSchema = z.object({
  code: z.string().trim().min(1),
  phoneNumberId: z.string().trim().regex(/^[0-9]+$/, "Invalid phone number id"),
  wabaId: z.string().trim().regex(/^[0-9]+$/, "Invalid WhatsApp Business Account id"),
});

async function saveConfig(
  organizationId: string,
  username: string,
  config: WhatsappIntegrationConfig,
  enabled: boolean
) {
  return prisma.integrationConfig.upsert({
    where: { organizationId_type: { organizationId, type: "WHATSAPP" } },
    update: { config: config as Prisma.InputJsonValue, enabled, connectedBy: username },
    create: {
      organizationId,
      type: "WHATSAPP",
      config: config as Prisma.InputJsonValue,
      enabled,
      connectedBy: username,
    },
  });
}

/**
 * Finishes the "Connect WhatsApp" (Embedded Signup) flow for one org:
 * swaps the code from Meta's pop-up for a business token, registers the
 * number with the Cloud API, and points that WhatsApp account's webhooks at
 * this CRM — so many separately deployed CRMs can share one Meta app.
 */
export async function connectWhatsapp(
  organizationId: string,
  username: string,
  input: z.infer<typeof connectSchema>
) {
  const { access_token: accessToken } = await graph<{ access_token?: string }>(
    `/oauth/access_token?${new URLSearchParams({
      client_id: env.metaAppId,
      client_secret: env.metaAppSecret,
      code: input.code,
    })}`
  );
  if (!accessToken) throw new Error("Meta did not return an access token");

  const previous = await getWhatsappConfig(organizationId);
  // Reconnecting the same number reuses its PIN; Meta rejects a different one.
  const registrationPin =
    previous?.phoneNumberId === input.phoneNumberId && previous.registrationPin
      ? previous.registrationPin
      : String(randomInt(100000, 1000000));
  const config: WhatsappIntegrationConfig = {
    phoneNumberId: input.phoneNumberId,
    businessAccountId: input.wabaId,
    accessToken,
    webhookVerifyToken: randomBytes(24).toString("hex"),
    registrationPin,
    connectedVia: "embedded_signup",
  };

  // Saved (switched off) first: Meta checks the verify token against our
  // webhook while we subscribe below.
  await saveConfig(organizationId, username, config, false);

  await graph(`/${input.phoneNumberId}/register`, {
    method: "POST",
    token: accessToken,
    body: { messaging_product: "whatsapp", pin: registrationPin },
  });
  await graph(`/${input.wabaId}/subscribed_apps`, {
    method: "POST",
    token: accessToken,
    body: {
      override_callback_uri: `${env.publicApiUrl}/api/whatsapp/webhook`,
      verify_token: config.webhookVerifyToken,
    },
  });
  const phone = await graph<{ display_phone_number?: string; verified_name?: string }>(
    `/${input.phoneNumberId}?fields=display_phone_number,verified_name`,
    { token: accessToken }
  );

  return saveConfig(
    organizationId,
    username,
    { ...config, displayPhoneNumber: phone.display_phone_number, verifiedName: phone.verified_name },
    true
  );
}

/** Stops this org's WhatsApp: unsubscribes its webhooks (best effort) and forgets the token. */
export async function disconnectWhatsapp(organizationId: string, username: string) {
  const config = await getWhatsappConfig(organizationId);
  if (config?.businessAccountId && config.accessToken) {
    await graph(`/${config.businessAccountId}/subscribed_apps`, {
      method: "DELETE",
      token: config.accessToken,
    }).catch(() => {
      // The token may already be revoked; the CRM side is cleared regardless.
    });
  }
  // The PIN is kept so reconnecting the same number later still works.
  return saveConfig(
    organizationId,
    username,
    config?.registrationPin
      ? { phoneNumberId: config.phoneNumberId, registrationPin: config.registrationPin }
      : {},
    false
  );
}

function requireAdmin(role: string) {
  if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
    throw new HttpError(403, "Only admins can connect WhatsApp");
  }
}

/** Behind login: the Connect / Disconnect WhatsApp buttons in Settings → Integrations. */
export const whatsappConnectionRouter = Router();

/** POST /api/whatsapp/connection — finish the Embedded Signup pop-up. */
whatsappConnectionRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const { organizationId, role, username } = req.session!;
    requireAdmin(role);
    if (!env.isWhatsappSignupConfigured) {
      throw new HttpError(503, "The Connect WhatsApp button isn't set up on this server yet.");
    }
    const parsed = connectSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }

    try {
      const row = await connectWhatsapp(organizationId, username, parsed.data);
      res.json({ integration: toIntegrationResponse("WHATSAPP", row) });
    } catch (err) {
      throw new HttpError(502, `Could not connect WhatsApp: ${err instanceof Error ? err.message : err}`);
    }
  })
);

/** DELETE /api/whatsapp/connection — disconnect. */
whatsappConnectionRouter.delete(
  "/",
  asyncHandler(async (req, res) => {
    const { organizationId, role, username } = req.session!;
    requireAdmin(role);
    const row = await disconnectWhatsapp(organizationId, username);
    res.json({ integration: toIntegrationResponse("WHATSAPP", row) });
  })
);
