import type { Channel, ContainerType, Quotation, ShipmentMode } from "@prisma/client";
import { prisma } from "@/config/prisma";
import { matchRateCard, type MatchedQuote } from "@/modules/rate-cards/rate-card-matcher";

export interface AiDraftInput {
  /** Shown on the quotation, e.g. the sender's name or address. */
  customerName: string;
  /** Name to look for among existing customers, if known. */
  customerLookupName: string | null;
  channel: Channel;
  receivedAt: Date;
  origin: string;
  destination: string;
  mode: ShipmentMode | null;
  containerType: ContainerType | null;
  containers: number | null;
  cargo: string | null;
  /** 0-100. */
  aiConfidence: number;
}

/**
 * Prices an AI-extracted enquiry against the org's rate card and saves it as
 * an AI_DRAFTING quotation. Returns null when no rate card row matches, so
 * the caller can tell the user a rate is missing.
 */
export async function draftAiQuotation(
  organizationId: string,
  input: AiDraftInput
): Promise<{ quotation: Quotation; match: MatchedQuote } | null> {
  const mode: ShipmentMode = input.mode ?? "SEA";
  const match = await matchRateCard(organizationId, {
    origin: input.origin,
    destination: input.destination,
    mode,
    containerType: input.containerType,
    containers: input.containers,
  });
  if (!match) return null;

  const enquiryRef = `ENQ-AI-${Date.now().toString(36).toUpperCase()}`;
  const customer = await prisma.customer.findFirst({
    where: {
      organizationId,
      name: { contains: input.customerLookupName ?? "__none__", mode: "insensitive" },
    },
  });

  const quotation = await prisma.quotation.create({
    data: {
      organizationId,
      customerId: customer?.id,
      enquiryRef,
      customerName: input.customerName,
      channel: input.channel,
      origin: input.origin,
      destination: input.destination,
      containers: input.containers ?? 1,
      containerType: input.containerType ?? "FT40",
      cargo: input.cargo ?? "General cargo",
      receivedAt: input.receivedAt,
      status: "AI_DRAFTING",
      aiConfidence: Math.round(input.aiConfidence),
      baseRate: match.baseRate,
      fuelSurcharge: match.fuelSurcharge,
      portCharges: match.portCharges,
      margin: match.margin,
      totalQuote: match.total,
      salesRep: "AI Agent",
    },
  });

  await prisma.activityItem.create({
    data: {
      organizationId,
      type: "QUOTATION",
      message: `AI drafted quote ${enquiryRef} for ${quotation.customerName} (${quotation.origin} → ${quotation.destination}) from ${
        input.channel === "WHATSAPP" ? "a WhatsApp" : "an email"
      } enquiry`,
      actor: "AI Agent",
    },
  });

  return { quotation, match };
}

/** Explains a missing rate card match to the user. */
export function noRateCardNote(origin: string | null, destination: string | null): string {
  return `No rate card row matches ${origin} → ${destination}. Add one in Settings → Rate Card.`;
}
