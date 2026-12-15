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
