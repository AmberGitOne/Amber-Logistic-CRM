import type { ContainerType, RateCard, ShipmentMode } from "@prisma/client";
import { prisma } from "@/config/prisma";

export interface EnquiryForMatching {
  origin: string;
  destination: string;
  mode: ShipmentMode;
  containerType: ContainerType | null;
  containers: number | null;
}

export interface MatchedQuote {
  rateCard: RateCard;
  baseRate: number;
  fuelSurcharge: number;
  portCharges: number;
  margin: number;
  total: number;
}

/** Case-insensitive "does the enquiry's place name contain/match this rate card's place name" check, with "ANY" as a wildcard. */
function placeMatches(cardValue: string, enquiryValue: string): boolean {
  const card = cardValue.trim().toLowerCase();
  const enquiry = enquiryValue.trim().toLowerCase();
  if (card === "any") return true;
  return enquiry.includes(card) || card.includes(enquiry);
}

/**
 * Finds the best-matching active RateCard row for an extracted enquiry and
 * computes the resulting quote. Scoring prefers the most specific match
 * (exact container type + carrier + tight volume tier) over a generic
 * "ANY" catch-all row, so a seeded default never outranks a real lane rate.
 */
export async function matchRateCard(
  organizationId: string,
  enquiry: EnquiryForMatching
): Promise<MatchedQuote | null> {
  const candidates = await prisma.rateCard.findMany({
    where: { organizationId, isActive: true, mode: enquiry.mode },
  });

  const now = new Date();
  let best: { card: RateCard; score: number } | null = null;

  for (const card of candidates) {
    if (card.validFrom && card.validFrom > now) continue;
    if (card.validTo && card.validTo < now) continue;
    if (!placeMatches(card.origin, enquiry.origin)) continue;
    if (!placeMatches(card.destination, enquiry.destination)) continue;
    if (card.containerType && enquiry.containerType && card.containerType !== enquiry.containerType) {
      continue;
    }
    if (
      enquiry.containers != null &&
      ((card.minUnits != null && enquiry.containers < card.minUnits) ||
        (card.maxUnits != null && enquiry.containers > card.maxUnits))
    ) {
      continue;
    }

    let score = 0;
    if (card.origin.trim().toLowerCase() !== "any") score += 2;
    if (card.destination.trim().toLowerCase() !== "any") score += 2;
    if (card.containerType) score += 2;
    if (card.carrier) score += 1;
    if (card.minUnits != null || card.maxUnits != null) score += 1;

    if (!best || score > best.score) {
      best = { card, score };
    }
  }

  if (!best) return null;

  const { card } = best;
  const units = Math.max(1, enquiry.containers ?? 1);
  const baseRate = card.baseRate * units;
  const fuelSurcharge = Math.round((baseRate * card.fuelSurchargePercent) / 100);
  const portCharges = card.portCharges * units;
  const subtotal = baseRate + fuelSurcharge + portCharges;
  const margin = Math.round((subtotal * card.marginPercent) / 100);
  const total = subtotal + margin;

  return { rateCard: card, baseRate, fuelSurcharge, portCharges, margin, total };
}
