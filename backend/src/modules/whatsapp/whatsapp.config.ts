import { prisma } from "@/config/prisma";

/** Graph API version used for every WhatsApp Cloud API call. */
export const GRAPH_API = "https://graph.facebook.com/v21.0";

/** The WhatsApp fields saved in Settings → Integrations. */
export interface WhatsappIntegrationConfig {
  phoneNumberId?: string;
  businessAccountId?: string;
  accessToken?: string;
  webhookVerifyToken?: string;
  /** Meta app secret, used to check that webhook calls really come from Meta. */
  appSecret?: string;
  /** Set when connected with the Connect WhatsApp button. */
  connectedVia?: "embedded_signup";
  displayPhoneNumber?: string;
  verifiedName?: string;
  /** Two-step verification PIN we set when registering the number with the Cloud API. */
  registrationPin?: string;
}

/** The enabled WhatsApp integration that owns this Meta phone number id, if any. */
export async function findOrgByPhoneNumberId(phoneNumberId: string) {
  const row = await prisma.integrationConfig.findFirst({
    where: { type: "WHATSAPP", enabled: true, config: { path: ["phoneNumberId"], equals: phoneNumberId } },
  });
  return row ? { organizationId: row.organizationId, config: row.config as WhatsappIntegrationConfig } : null;
}

/** Whether any org saved this webhook verify token (Meta checks it once, when the webhook is set up). */
export async function isKnownVerifyToken(token: string): Promise<boolean> {
  const row = await prisma.integrationConfig.findFirst({
    where: { type: "WHATSAPP", config: { path: ["webhookVerifyToken"], equals: token } },
    select: { id: true },
  });
  return Boolean(row);
}

export async function getWhatsappConfig(organizationId: string): Promise<WhatsappIntegrationConfig | null> {
  const row = await prisma.integrationConfig.findUnique({
    where: { organizationId_type: { organizationId, type: "WHATSAPP" } },
  });
  return row ? (row.config as WhatsappIntegrationConfig) : null;
}
