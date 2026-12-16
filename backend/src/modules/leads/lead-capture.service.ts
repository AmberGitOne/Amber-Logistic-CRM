import type { EmailThread } from "@prisma/client";
import { prisma } from "@/config/prisma";
import type { ExtractedQuotationRequirements } from "@/modules/ai-quotation/gemini.service";

/** Trims and caps to the lead form's own limits, so captured leads stay editable. */
function clip(value: string | null | undefined, max: number): string | null {
  return value?.trim().slice(0, max) || null;
}

/**
 * Adds the sender of an AI-classified enquiry email to the Leads list.
 *
 * Every enquiry thread gets its own lead, even from a sender who already
 * has one. Re-analyzing a thread (e.g. a new reply) never adds a second
 * lead; it only fills in a phone/company that was missing.
 */
export async function captureLeadFromEmail(
  thread: EmailThread,
  extracted: ExtractedQuotationRequirements
): Promise<void> {
  const { organizationId } = thread;
  const email = thread.fromEmail.trim().toLowerCase();
  const phone = clip(extracted.contactPhone, 60);
  const company = clip(extracted.contactCompany, 160);

  await prisma.$transaction(
    async (tx) => {
      // Serialize per thread, so a thread analyzed twice at once can't add two leads.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`lead:${thread.id}`}))`;

      const existing = await tx.lead.findFirst({
        where: { organizationId, emailThreadId: thread.id },
        orderBy: { createdAt: "asc" },
      });

      if (existing) {
        const missing = {
          ...(!existing.phone && phone ? { phone } : {}),
          ...(!existing.company && company ? { company } : {}),
        };
        if (Object.keys(missing).length > 0) {
          await tx.lead.update({ where: { id: existing.id }, data: missing });
        }
        return;
      }

      const shipBy = extracted.targetShipmentDate ? new Date(extracted.targetShipmentDate) : null;
      const notes = [
        extracted.classificationReason,
        extracted.weight && `Weight/volume: ${extracted.weight}`,
        extracted.specialRequirements && `Special requirements: ${extracted.specialRequirements}`,
      ]
        .filter(Boolean)
        .join("\n");

      await tx.lead.create({
        data: {
          organizationId,
          source: "EMAIL",
          emailThreadId: thread.id,
          name: clip(thread.fromName, 160) ?? clip(extracted.contactName, 160) ?? email,
          email,
          phone,
          company,
          origin: clip(extracted.origin, 120),
          destination: clip(extracted.destination, 120),
          containers: extracted.containers,
          containerType: extracted.containerType,
          mode: extracted.mode,
          cargo: clip(extracted.cargo, 200),
          incoterms: clip(extracted.incoterms, 60),
          targetShipmentDate: shipBy && !Number.isNaN(shipBy.getTime()) ? shipBy : null,
          notes: clip(notes, 2000),
        },
      });
    },
    // Many threads can be captured at once on a first sync; allow for queueing.
    { maxWait: 30_000, timeout: 30_000 }
  );
}

/**
 * Adds a WhatsApp enquirer to the Leads list, returning the lead's id.
 *
 * WhatsApp has no threads, so a contact keeps one open lead: later messages
 * only fill in details the lead is still missing. Once their lead is closed
 * or lost, a new enquiry starts a fresh lead.
 */
export async function captureLeadFromWhatsapp(params: {
  organizationId: string;
  /** International format, e.g. "+919876543210". */
  phone: string;
  profileName: string | null;
  extracted: ExtractedQuotationRequirements;
}): Promise<string> {
  const { organizationId, phone, profileName, extracted } = params;
  const shipBy = extracted.targetShipmentDate ? new Date(extracted.targetShipmentDate) : null;
  const details = {
    email: clip(extracted.contactEmail, 160)?.toLowerCase() ?? null,
    company: clip(extracted.contactCompany, 160),
    origin: clip(extracted.origin, 120),
    destination: clip(extracted.destination, 120),
    containers: extracted.containers,
    containerType: extracted.containerType,
    mode: extracted.mode,
    cargo: clip(extracted.cargo, 200),
    incoterms: clip(extracted.incoterms, 60),
    targetShipmentDate: shipBy && !Number.isNaN(shipBy.getTime()) ? shipBy : null,
  };

  return prisma.$transaction(
    async (tx) => {
      // Serialize per contact, so two messages at once can't add two leads.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`lead:wa:${organizationId}:${phone}`}))`;

      const existing = await tx.lead.findFirst({
        where: {
          organizationId,
          source: "WHATSAPP",
          phone,
          status: { notIn: ["DEAL_CLOSED", "LOST"] },
        },
        orderBy: { createdAt: "desc" },
      });

      if (existing) {
        const missing = Object.fromEntries(
          Object.entries(details).filter(
            ([key, value]) => value !== null && existing[key as keyof typeof details] === null
          )
        );
        if (Object.keys(missing).length > 0) {
          await tx.lead.update({ where: { id: existing.id }, data: missing });
        }
        return existing.id;
      }

      const digits = (value: string | null) => value?.replace(/[^0-9]/g, "") ?? "";
      const otherPhone =
        extracted.contactPhone && !digits(phone).endsWith(digits(extracted.contactPhone).slice(-10))
          ? extracted.contactPhone
          : null;
      const notes = [
        extracted.classificationReason,
        otherPhone && `Other number shared: ${otherPhone}`,
        extracted.weight && `Weight/volume: ${extracted.weight}`,
        extracted.specialRequirements && `Special requirements: ${extracted.specialRequirements}`,
      ]
        .filter(Boolean)
        .join("\n");

      const lead = await tx.lead.create({
        data: {
          organizationId,
          source: "WHATSAPP",
          name: clip(profileName, 160) ?? clip(extracted.contactName, 160) ?? phone,
          phone,
          ...details,
          notes: clip(notes, 2000),
        },
      });
      return lead.id;
    },
    { maxWait: 30_000, timeout: 30_000 }
  );
}
