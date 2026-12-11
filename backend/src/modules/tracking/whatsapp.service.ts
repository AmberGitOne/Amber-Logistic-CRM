import { prisma } from "@/config/prisma";

interface WhatsappConfig {
  phoneNumberId?: string;
  accessToken?: string;
}

export class WhatsappNotConfiguredError extends Error {
  constructor() {
    super(
      "WhatsApp isn't connected yet. Go to Settings → Integrations and fill in the WhatsApp Business API phone number ID + access token, then enable it."
    );
  }
}

export class WhatsappSendError extends Error {}

/** Looks up this org's enabled WhatsApp Business integration config, or null if not set up. */
async function getWhatsappConfig(organizationId: string): Promise<WhatsappConfig | null> {
  const row = await prisma.integrationConfig.findUnique({
    where: { organizationId_type: { organizationId, type: "WHATSAPP" } },
  });
  if (!row || !row.enabled) return null;

  const config = row.config as WhatsappConfig;
  if (!config.phoneNumberId || !config.accessToken) return null;
  return config;
}

/**
 * Sends a free-form text message via the WhatsApp Business Cloud API
 * (Meta Graph API). Throws WhatsappNotConfiguredError if the org hasn't
 * connected/enabled WhatsApp yet, or WhatsappSendError with a readable
 * message if Meta's API itself rejects the request (invalid number,
 * expired token, outside the 24h customer-service window without an
 * approved template, etc.).
 */
export async function sendWhatsappMessage(
  organizationId: string,
  toPhone: string,
  body: string
): Promise<void> {
  const config = await getWhatsappConfig(organizationId);
  if (!config) throw new WhatsappNotConfiguredError();

  // Meta expects digits only (no "+", spaces, or dashes) in the "to" field.
  const to = toPhone.replace(/[^0-9]/g, "");

  const res = await fetch(
    `https://graph.facebook.com/v21.0/${config.phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body },
      }),
    }
  );

  if (!res.ok) {
    const errJson = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    const metaMessage: string | undefined = errJson?.error?.message;
    throw new WhatsappSendError(
      metaMessage
        ? `WhatsApp couldn't send this message: ${metaMessage}`
        : `WhatsApp API returned ${res.status} while sending the update.`
    );
  }
}
