import type { Prisma } from "@prisma/client";
import { prisma } from "@/config/prisma";
import { env } from "@/config/env";
import { enqueueAiTask } from "@/modules/ai-quotation/ai-quotation.service";
import { draftAiQuotation, noRateCardNote } from "@/modules/ai-quotation/draft-quotation";
import { classifyAndExtract, type GeminiAttachmentInput } from "@/modules/ai-quotation/gemini.service";
import { captureLeadFromWhatsapp } from "@/modules/leads/lead-capture.service";
import { GRAPH_API, getWhatsappConfig } from "@/modules/whatsapp/whatsapp.config";

export interface InboundMessage {
  waMessageId: string;
  fromPhone: string;
  fromName: string | null;
  type: string;
  body: string | null;
  mediaId: string | null;
  mediaMimeType: string | null;
  mediaFilename: string | null;
  receivedAt: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Earlier, already-read messages included for context. */
const CONTEXT_MESSAGES = 15;
const MAX_ATTACHMENTS = 3;
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;
const READABLE_MEDIA = ["application/pdf", "image/", "audio/"];
/** A quotation still awaiting review that a repeat request shouldn't duplicate. */
const OPEN_QUOTE_STATUSES = ["AI_DRAFTING", "PENDING_APPROVAL"] as const;
/** Most failures are brief AI overloads; quota errors just fail again until reset. */
const FAILED_RETRY_AFTER_MS = 10 * 60 * 1000;

/** Saves incoming messages; ones already stored (Meta retries) are skipped. */
export async function storeInboundMessages(organizationId: string, messages: InboundMessage[]) {
  if (messages.length === 0) return;
  await prisma.whatsappMessage.createMany({
    data: messages.map((m) => ({ organizationId, ...m })),
    skipDuplicates: true,
  });
}

/**
 * Queues AI analysis of one contact's unread messages. A contact already in
 * the queue isn't added twice; the queued run reads everything received by
 * the time it starts, so a burst of short messages is analyzed together.
 */
export function queueConversation(organizationId: string, phone: string) {
  // Allowed while a run is in progress: that run only covers messages it already read.
  enqueueAiTask(`whatsapp:${organizationId}:${phone}`, () => analyzeConversation(organizationId, phone), {
    whileRunning: true,
  });
}

async function downloadMedia(
  accessToken: string,
  mediaId: string
): Promise<{ data: string; mimeType: string } | null> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const metaRes = await fetch(`${GRAPH_API}/${mediaId}`, { headers });
  if (!metaRes.ok) return null;
  const meta = (await metaRes.json()) as { url?: string; mime_type?: string; file_size?: number };
  if (!meta.url || (meta.file_size ?? 0) > MAX_ATTACHMENT_BYTES) return null;

  const fileRes = await fetch(meta.url, { headers });
  if (!fileRes.ok) return null;
  const bytes = Buffer.from(await fileRes.arrayBuffer());
  if (bytes.length > MAX_ATTACHMENT_BYTES) return null;
  // Gemini rejects codec parameters, e.g. WhatsApp voice notes' "audio/ogg; codecs=opus".
  const mimeType = (meta.mime_type ?? "application/octet-stream").split(";")[0].trim();
  return { data: bytes.toString("base64"), mimeType };
}

function transcriptLine(m: { receivedAt: Date; type: string; body: string | null; mediaFilename: string | null }) {
  const time = m.receivedAt.toISOString().slice(0, 16).replace("T", " ");
  const attachment = m.type === "text" || m.type === "interactive" || m.type === "button" || m.type === "location"
    ? ""
    : `[${m.type}${m.mediaFilename ? `: ${m.mediaFilename}` : ""} attached] `;
  return `[${time} UTC] ${attachment}${m.body ?? ""}`.trim();
}

/** Whether this contact already has an AI quotation from WhatsApp still awaiting review. */
async function hasOpenWhatsappQuote(organizationId: string, phone: string): Promise<boolean> {
  const recent = await prisma.whatsappMessage.findMany({
    where: {
      organizationId,
      fromPhone: phone,
      quotationId: { not: null },
      receivedAt: { gte: new Date(Date.now() - DAY_MS) },
    },
    select: { quotationId: true },
  });
  const ids = recent.map((m) => m.quotationId!);
  if (ids.length === 0) return false;
  const open = await prisma.quotation.count({
    where: { id: { in: ids }, status: { in: [...OPEN_QUOTE_STATUSES] } },
  });
  return open > 0;
}

/**
 * Reads a contact's unread messages (with earlier ones for context) with the
 * AI. An enquiry adds or updates their lead; a quotation request with a
 * route also drafts an AI quotation, unless one from WhatsApp is already
 * awaiting review for them. Errors are saved on the messages and retried.
 */
export async function analyzeConversation(organizationId: string, phone: string): Promise<void> {
  if (!env.isGeminiConfigured) return; // stays unread until Gemini is set up

  const pending = await prisma.whatsappMessage.findMany({
    where: { organizationId, fromPhone: phone, analyzedAt: null },
    orderBy: { receivedAt: "asc" },
  });
  if (pending.length === 0) return;
  const pendingIds = pending.map((m) => m.id);
  const latest = pending[pending.length - 1];

  try {
    const context = await prisma.whatsappMessage.findMany({
      where: {
        organizationId,
        fromPhone: phone,
        analyzedAt: { not: null },
        receivedAt: { gte: new Date(pending[0].receivedAt.getTime() - DAY_MS) },
      },
      orderBy: { receivedAt: "desc" },
      take: CONTEXT_MESSAGES,
    });

    const attachments: GeminiAttachmentInput[] = [];
    const config = await getWhatsappConfig(organizationId);
    if (config?.accessToken) {
      const withMedia = pending
        .filter((m) => m.mediaId && READABLE_MEDIA.some((p) => (m.mediaMimeType ?? "").startsWith(p)))
        .slice(-MAX_ATTACHMENTS);
      for (const m of withMedia) {
        const file = await downloadMedia(config.accessToken, m.mediaId!);
        if (file) attachments.push({ filename: m.mediaFilename ?? `${m.type}-${m.id}`, ...file });
      }
    }

    const name = [...pending].reverse().find((m) => m.fromName)?.fromName ?? null;
    const lines = [
      ...(context.length > 0 ? ["(earlier messages)", ...context.reverse().map(transcriptLine), "(new messages)"] : []),
      ...pending.map(transcriptLine),
    ];

    const result = await classifyAndExtract({
      channel: "whatsapp",
      from: name ? `${name} (${phone})` : phone,
      bodyText: lines.join("\n"),
      attachments,
    });
    if (!result) return;

    const isEnquiry = result.isQuotationRequest || result.isSalesEnquiry;
    let leadId: string | null = null;
    let quotationId: string | null = null;
    let pricingNote: string | null = null;

    if (isEnquiry) {
      leadId = await captureLeadFromWhatsapp({ organizationId, phone, profileName: name, extracted: result });
    }

    if (result.isQuotationRequest) {
      if (!result.origin || !result.destination) {
        pricingNote = "Origin/destination could not be determined from the conversation.";
      } else if (await hasOpenWhatsappQuote(organizationId, phone)) {
        pricingNote = "A quotation from this contact is already awaiting review, so no new one was drafted.";
      } else {
        const drafted = await draftAiQuotation(organizationId, {
          customerName: name ?? phone,
          customerLookupName: name,
          channel: "WHATSAPP",
          receivedAt: latest.receivedAt,
          origin: result.origin,
          destination: result.destination,
          mode: result.mode,
          containerType: result.containerType,
          containers: result.containers,
          cargo: result.cargo,
          aiConfidence: (result.classificationConfidence + result.extractionConfidence) / 2,
        });
        if (drafted) {
          quotationId = drafted.quotation.id;
          if (leadId) {
            await prisma.lead.updateMany({
              where: { id: leadId, quotationId: null },
              data: { quotationId },
            });
          }
        } else {
          pricingNote = noRateCardNote(result.origin, result.destination);
        }
      }
    }

    const analyzedAt = new Date();
    await prisma.$transaction([
      prisma.whatsappMessage.updateMany({
        where: { id: { in: pendingIds } },
        data: { analyzedAt, errorMessage: null },
      }),
      prisma.whatsappMessage.update({
        where: { id: latest.id },
        data: {
          isEnquiry,
          isQuotationRequest: result.isQuotationRequest,
          aiResult: { ...result, pricingNote } as unknown as Prisma.InputJsonValue,
          leadId,
          quotationId,
        },
      }),
    ]);
  } catch (err) {
    await prisma.whatsappMessage.updateMany({
      where: { id: { in: pendingIds } },
      data: { errorMessage: err instanceof Error ? err.message : String(err) },
    });
  }
}

/**
 * Re-queues contacts whose recent messages were never read — the queue lives
 * in memory, so a restart drops it, and AI outages leave errors. Failed ones
 * wait 10 minutes between attempts.
 */
export async function recoverUnreadWhatsapp() {
  if (!env.isGeminiConfigured) return;
  const unread = await prisma.whatsappMessage.findMany({
    where: {
      analyzedAt: null,
      receivedAt: { gte: new Date(Date.now() - DAY_MS) },
      OR: [{ errorMessage: null }, { updatedAt: { lt: new Date(Date.now() - FAILED_RETRY_AFTER_MS) } }],
    },
    distinct: ["organizationId", "fromPhone"],
    select: { organizationId: true, fromPhone: true },
  });
  for (const m of unread) queueConversation(m.organizationId, m.fromPhone);
}
