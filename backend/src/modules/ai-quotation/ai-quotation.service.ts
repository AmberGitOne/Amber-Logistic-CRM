import { prisma } from "@/config/prisma";
import * as gmailService from "@/modules/gmail/gmail.service";
import { classifyAndExtract } from "@/modules/ai-quotation/gemini.service";
import { captureLeadFromEmail } from "@/modules/leads/lead-capture.service";
import { matchRateCard } from "@/modules/rate-cards/rate-card-matcher";
import type { ContainerType, ShipmentMode } from "@prisma/client";

/**
 * Runs the full email -> quotation pipeline for one EmailThread:
 *  1. Fetch full message bodies + attachments from Gmail.
 *  2. Ask Gemini to classify + extract shipment requirements.
 *  3. If it's a quotation request or general sales enquiry, add the sender
 *     to the Leads list.
 *  4. If it's a quotation request, match against the org's RateCard and
 *     auto-draft a Quotation (status AI_DRAFTING, same as the rest of the
 *     product's "AI enquiry inbox" concept).
 *
 * Designed to be called fire-and-forget right after Gmail sync — never
 * throws past this function (errors are captured into the AiQuotationRequest
 * row's errorMessage/FAILED status) so a Gemini hiccup can't break sync.
 */
export async function analyzeThread(organizationId: string, emailThreadId: string): Promise<void> {
  const thread = await prisma.emailThread.findFirst({
    where: { id: emailThreadId, organizationId },
  });
  if (!thread) return;

  // Only analyze real inbound mail — skip our own Sent/Drafts, and skip
  // Trash/Spam, to avoid wasting Gemini calls on noise.
  const skipLabels = new Set(["SENT", "DRAFT", "TRASH", "SPAM"]);
  if (thread.labelIds.some((l) => skipLabels.has(l))) return;

  await prisma.aiQuotationRequest.upsert({
    where: { emailThreadId },
    update: {},
    create: { organizationId, emailThreadId, status: "PENDING" },
  });

  try {
    const messages = await gmailService.getThreadMessages(organizationId, thread.gmailThreadId);
    const lastMessage = messages[messages.length - 1];
    if (!lastMessage) return;

    const bodyText =
      lastMessage.bodyText ?? (lastMessage.bodyHtml ? stripHtml(lastMessage.bodyHtml) : thread.snippet);

    const attachmentsAnalyzed: string[] = [];
    const geminiAttachments = [];
    const READABLE = ["application/pdf", "image/"];
    for (const att of lastMessage.attachments) {
      if (!READABLE.some((p) => att.mimeType.startsWith(p))) continue;
      if (att.size > 15 * 1024 * 1024) continue; // keep inline payloads reasonable
      const buffer = await gmailService.getAttachment(organizationId, lastMessage.id, att.attachmentId);
      geminiAttachments.push({
        filename: att.filename,
        mimeType: att.mimeType,
        data: buffer.toString("base64"),
      });
      attachmentsAnalyzed.push(att.filename);
    }

    const result = await classifyAndExtract({
      subject: thread.subject,
      bodyText,
      fromEmail: thread.fromEmail,
      attachments: geminiAttachments,
    });

    if (!result) return; // Gemini not configured — leave as PENDING

    if (result.isQuotationRequest || result.isSalesEnquiry) {
      await captureLeadFromEmail(thread, result);
    }

    if (!result.isQuotationRequest) {
      await prisma.aiQuotationRequest.update({
        where: { emailThreadId },
        data: {
          status: "NOT_A_QUOTATION",
          isQuotationRequest: false,
          classificationConfidence: result.classificationConfidence,
          classificationReason: result.classificationReason,
          rawAiResponse: result as never,
          attachmentsAnalyzed,
          errorMessage: null, // clear any stale error from a previous failed attempt
        },
      });
      return;
    }

    await prisma.aiQuotationRequest.update({
      where: { emailThreadId },
      data: {
        status: "EXTRACTED",
        isQuotationRequest: true,
        classificationConfidence: result.classificationConfidence,
        classificationReason: result.classificationReason,
        extractedOrigin: result.origin,
        extractedDestination: result.destination,
        extractedContainers: result.containers,
        extractedContainerType: result.containerType as ContainerType | null,
        extractedMode: (result.mode as ShipmentMode | null) ?? "SEA",
        extractedCargo: result.cargo,
        extractedWeight: result.weight,
        extractedIncoterms: result.incoterms,
        extractedTargetShipmentDate: result.targetShipmentDate ? new Date(result.targetShipmentDate) : null,
        extractedSpecialRequirements: result.specialRequirements,
        extractionConfidence: result.extractionConfidence,
        rawAiResponse: result as never,
        attachmentsAnalyzed,
        errorMessage: null, // clear any stale error from a previous failed attempt
      },
    });

    if (result.origin && result.destination) {
      await draftQuotationFromExtraction(organizationId, emailThreadId);
    } else {
      await prisma.aiQuotationRequest.update({
        where: { emailThreadId },
        data: {
          status: "NEEDS_RATE_CARD",
          pricingNote: "Origin/destination could not be determined from the email.",
        },
      });
    }
  } catch (err) {
    await prisma.aiQuotationRequest.update({
      where: { emailThreadId },
      data: { status: "FAILED", errorMessage: err instanceof Error ? err.message : String(err) },
    });
  }
}

/** Matches an already-EXTRACTED request against the rate card and creates/updates its Quotation. */
async function draftQuotationFromExtraction(organizationId: string, emailThreadId: string) {
  const request = await prisma.aiQuotationRequest.findUnique({
    where: { emailThreadId },
    include: { emailThread: true },
  });
  if (!request) return;

  const mode: ShipmentMode = request.extractedMode ?? "SEA";
  const match = await matchRateCard(organizationId, {
    origin: request.extractedOrigin ?? "",
    destination: request.extractedDestination ?? "",
    mode,
    containerType: request.extractedContainerType,
    containers: request.extractedContainers,
  });

  if (!match) {
    await prisma.aiQuotationRequest.update({
      where: { emailThreadId },
      data: {
        status: "NEEDS_RATE_CARD",
        pricingNote: `No rate card row matches ${request.extractedOrigin} → ${request.extractedDestination}. Add one in Settings → Rate Card.`,
      },
    });
    return;
  }

  const enquiryRef = `ENQ-AI-${Date.now().toString(36).toUpperCase()}`;
  const customer = await prisma.customer.findFirst({
    where: {
      organizationId,
      name: { contains: request.emailThread.fromName ?? "__none__", mode: "insensitive" },
    },
  });

  const quotation = await prisma.quotation.create({
    data: {
      organizationId,
      customerId: customer?.id,
      enquiryRef,
      customerName: request.emailThread.fromName ?? request.emailThread.fromEmail,
      channel: "EMAIL",
      origin: request.extractedOrigin ?? "",
      destination: request.extractedDestination ?? "",
      containers: request.extractedContainers ?? 1,
      containerType: request.extractedContainerType ?? "FT40",
      cargo: request.extractedCargo ?? "General cargo",
      receivedAt: request.emailThread.lastMessageAt,
      status: "AI_DRAFTING",
      aiConfidence: Math.round(
        ((request.classificationConfidence ?? 0) + (request.extractionConfidence ?? 0)) / 2
      ),
      baseRate: match.baseRate,
      fuelSurcharge: match.fuelSurcharge,
      portCharges: match.portCharges,
      margin: match.margin,
      totalQuote: match.total,
      salesRep: "AI Agent",
    },
  });

  await prisma.aiQuotationRequest.update({
    where: { emailThreadId },
    data: {
      status: "QUOTED",
      matchedRateCardId: match.rateCard.id,
      quotedBaseRate: match.baseRate,
      quotedFuelSurcharge: match.fuelSurcharge,
      quotedPortCharges: match.portCharges,
      quotedMargin: match.margin,
      quotedTotal: match.total,
      quotationId: quotation.id,
      pricingNote: null, // clear any stale "no rate card match" note from a previous attempt
    },
  });

  await prisma.activityItem.create({
    data: {
      organizationId,
      type: "QUOTATION",
      message: `AI drafted quote ${enquiryRef} for ${quotation.customerName} (${quotation.origin} → ${quotation.destination}) from an email enquiry`,
      actor: "AI Agent",
    },
  });
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Gap between analyses — keeps us under Gemini's free-tier 15 requests/minute. */
const ANALYSIS_GAP_MS = 4_500;

/** Tail of the analysis queue; each queued thread chains onto it. */
let analysisQueue: Promise<void> = Promise.resolve();
/** Threads waiting or running, so one can't be queued twice. */
const queuedThreadIds = new Set<string>();

/**
 * Fire-and-forget entry point used by Gmail sync: queues analysis for a
 * batch of thread ids without blocking the sync response. Threads run one
 * at a time — analyzing a whole sync at once exceeds the Gmail and Gemini
 * per-minute limits, leaving most threads FAILED. Errors are swallowed here
 * too (they're already captured per-thread in the DB row).
 */
export function queueAnalysis(organizationId: string, emailThreadIds: string[]) {
  for (const id of emailThreadIds) {
    if (queuedThreadIds.has(id)) continue;
    queuedThreadIds.add(id);
    analysisQueue = analysisQueue
      .then(() => analyzeThread(organizationId, id))
      .catch(() => {
        // already recorded on the AiQuotationRequest row inside analyzeThread
      })
      .finally(() => queuedThreadIds.delete(id))
      .then(() => new Promise((resolve) => setTimeout(resolve, ANALYSIS_GAP_MS)));
  }
}
