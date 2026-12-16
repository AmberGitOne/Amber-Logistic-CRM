import { createHmac, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { asyncHandler } from "@/common/async-handler";
import { env } from "@/config/env";
import { findOrgByPhoneNumberId, isKnownVerifyToken } from "@/modules/whatsapp/whatsapp.config";
import {
  queueConversation,
  storeInboundMessages,
  type InboundMessage,
} from "@/modules/whatsapp/whatsapp.inbound.service";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Exact request bytes, kept for webhook signature checks (see app.ts). */
      rawBody?: Buffer;
    }
  }
}

/**
 * Public endpoints Meta calls (no login): GET once to verify the webhook,
 * then POST for every incoming message. Each POST is checked against the
 * org's Meta app secret, so nobody else can inject messages.
 */
export const whatsappWebhookRouter = Router();

/** GET /api/whatsapp/webhook — Meta's one-time subscription check. */
whatsappWebhookRouter.get(
  "/webhook",
  asyncHandler(async (req, res) => {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && typeof token === "string" && token && (await isKnownVerifyToken(token))) {
      res.status(200).type("text/plain").send(String(challenge ?? ""));
      return;
    }
    res.sendStatus(403);
  })
);

function hasValidSignature(rawBody: Buffer | undefined, header: string | undefined, appSecret: string) {
  if (!rawBody || !header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  const given = Buffer.from(header.slice("sha256=".length), "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// Just the parts of Meta's webhook payload we read.
interface WebhookPayload {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        messages?: Array<Record<string, unknown> & { id?: string; from?: string; timestamp?: string; type?: string }>;
      };
    }>;
  }>;
}

type Media = { id?: string; mime_type?: string; caption?: string; filename?: string };

/** Turns one Meta message into what we store; null for things with nothing to read (reactions, stickers...). */
function toInboundMessage(
  raw: Record<string, unknown> & { id?: string; from?: string; timestamp?: string; type?: string },
  profileName: string | null
): InboundMessage | null {
  if (!raw.id || !raw.from || !raw.type) return null;
  const type = raw.type;
  let body: string | null = null;
  let media: Media | null = null;

  if (type === "text") {
    body = (raw.text as { body?: string } | undefined)?.body ?? null;
  } else if (["image", "document", "audio", "video"].includes(type)) {
    media = (raw[type] as Media | undefined) ?? null;
    body = media?.caption ?? null;
    // Video is too heavy to send to the AI; keep only its caption.
    if (type === "video") media = null;
  } else if (type === "interactive") {
    const interactive = raw.interactive as
      | { button_reply?: { title?: string }; list_reply?: { title?: string; description?: string } }
      | undefined;
    body =
      interactive?.button_reply?.title ??
      [interactive?.list_reply?.title, interactive?.list_reply?.description].filter(Boolean).join(" — ") ??
      null;
  } else if (type === "button") {
    body = (raw.button as { text?: string } | undefined)?.text ?? null;
  } else if (type === "location") {
    const loc = raw.location as { name?: string; address?: string; latitude?: number; longitude?: number };
    body = `Shared location: ${[loc?.name, loc?.address].filter(Boolean).join(", ") || `${loc?.latitude}, ${loc?.longitude}`}`;
  }

  if (!body && !media?.id) return null;
  const seconds = Number(raw.timestamp);

  return {
    waMessageId: raw.id,
    fromPhone: `+${raw.from.replace(/[^0-9]/g, "")}`,
    fromName: profileName,
    type,
    body: body?.slice(0, 10_000) || null,
    mediaId: media?.id ?? null,
    mediaMimeType: media?.mime_type ?? null,
    mediaFilename: media?.filename ?? null,
    receivedAt: Number.isFinite(seconds) ? new Date(seconds * 1000) : new Date(),
  };
}

/** POST /api/whatsapp/webhook — incoming messages (and delivery statuses, which we ignore). */
whatsappWebhookRouter.post(
  "/webhook",
  asyncHandler(async (req, res) => {
    const payload = req.body as WebhookPayload;
    const signature = req.get("x-hub-signature-256");
    const queued: Array<{ organizationId: string; phone: string }> = [];
    let rejected = false;

    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        const phoneNumberId = value?.metadata?.phone_number_id;
        if (change.field !== "messages" || !phoneNumberId || !value?.messages?.length) continue;

        const org = await findOrgByPhoneNumberId(phoneNumberId);
        if (!org) continue; // not one of ours, or WhatsApp is switched off
        // Numbers connected with the button are signed with our own Meta app's secret.
        const appSecret = org.config.appSecret || env.metaAppSecret;
        if (!appSecret || !hasValidSignature(req.rawBody, signature, appSecret)) {
          // eslint-disable-next-line no-console
          console.warn(
            `[whatsapp] rejected webhook for org ${org.organizationId}: ${
              appSecret ? "bad signature" : "App Secret not set in Settings → Integrations"
            }`
          );
          rejected = true;
          continue;
        }

        const names = new Map(
          (value.contacts ?? []).map((c) => [c.wa_id ?? "", c.profile?.name?.trim() || null])
        );
        const messages = value.messages
          .map((m) => toInboundMessage(m, names.get(m.from ?? "") ?? null))
          .filter((m): m is InboundMessage => m !== null);

        // Stored before we answer, so a failure makes Meta retry instead of losing the message.
        await storeInboundMessages(org.organizationId, messages);
        for (const phone of new Set(messages.map((m) => m.fromPhone))) {
          queued.push({ organizationId: org.organizationId, phone });
        }
      }
    }

    res.sendStatus(rejected && queued.length === 0 ? 403 : 200);
    for (const { organizationId, phone } of queued) queueConversation(organizationId, phone);
  })
);
