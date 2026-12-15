import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";
import { buildQuotationPdf } from "@/modules/quotations/quotation-pdf.service";

export const quotationsRouter = Router();

/** GET /api/quotations/:id/pdf — renders the quotation as a PDF (inline for preview, `?download=1` to save). */
quotationsRouter.get(
  "/:id/pdf",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const { buffer, filename } = await buildQuotationPdf(organizationId, String(req.params.id));

    const disposition = req.query.download === "1" ? "attachment" : "inline";
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `${disposition}; filename="${filename}"`);
    res.setHeader("Content-Length", String(buffer.length));
    res.send(buffer);
  })
);

/** Only quotes still awaiting review can be edited; sent/won/lost quotes are locked. */
const EDITABLE_STATUSES = ["AI_DRAFTING", "PENDING_APPROVAL"] as const;

const quotationEditSchema = z.object({
  origin: z.string().trim().min(1, "Origin is required").max(120).optional(),
  destination: z.string().trim().min(1, "Destination is required").max(120).optional(),
  containers: z.coerce.number().int().min(1, "At least 1 container").max(999).optional(),
  containerType: z.enum(["FT20", "FT40", "FT40_HC"]).optional(),
  cargo: z.string().trim().min(1, "Cargo is required").max(200).optional(),
  baseRate: z.coerce.number().int().min(0).optional(),
  fuelSurcharge: z.coerce.number().int().min(0).optional(),
  portCharges: z.coerce.number().int().min(0).optional(),
  margin: z.coerce.number().int().min(0).optional(),
});

/** GET /api/quotations — all quotations for the current org */
quotationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const quotations = await prisma.quotation.findMany({
      where: { organizationId },
      orderBy: { receivedAt: "desc" },
    });
    res.json({ quotations });
  })
);

/** PATCH /api/quotations/:id/approve — move an AI-drafted quote to "SENT" */
quotationsRouter.patch(
  "/:id/approve",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const existing = await prisma.quotation.findFirst({
      where: { id: String(req.params.id), organizationId },
    });
    if (!existing) throw new HttpError(404, "Quotation not found");

    const updated = await prisma.quotation.update({
      where: { id: existing.id },
      data: { status: "SENT" },
    });
    res.json({ quotation: updated });
  })
);

/**
 * DELETE /api/quotations/:id — permanently delete a quotation (ADMIN /
 * DEVELOPER_ADMIN only). Leads keep existing, just unlinked. The email it
 * was drafted from goes back to "extracted", so the inbox doesn't show a
 * quote that no longer exists; Re-analyze drafts a fresh one.
 */
quotationsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;
    if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
      throw new HttpError(403, "Only admins can delete quotations");
    }

    const existing = await prisma.quotation.findFirst({
      where: { id: String(req.params.id), organizationId },
    });
    if (!existing) throw new HttpError(404, "Quotation not found");

    await prisma.$transaction([
      prisma.aiQuotationRequest.updateMany({
        where: { organizationId, quotationId: existing.id },
        data: {
          status: "EXTRACTED",
          quotationId: null,
          matchedRateCardId: null,
          quotedBaseRate: null,
          quotedFuelSurcharge: null,
          quotedPortCharges: null,
          quotedMargin: null,
          quotedTotal: null,
          pricingNote: `Quotation ${existing.enquiryRef} was deleted. Click Re-analyze to draft a new one.`,
        },
      }),
      prisma.quotation.delete({ where: { id: existing.id } }),
    ]);
    res.json({ success: true });
  })
);

/**
 * PATCH /api/quotations/:id — edit a quote's shipment details and pricing
 * before it is approved. Recomputes totalQuote from the four price
 * components so the stored total can never drift from its breakdown.
 */
quotationsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const existing = await prisma.quotation.findFirst({
      where: { id: String(req.params.id), organizationId },
    });
    if (!existing) throw new HttpError(404, "Quotation not found");

    if (!(EDITABLE_STATUSES as readonly string[]).includes(existing.status)) {
      throw new HttpError(409, "This quotation has already been sent and can no longer be edited");
    }

    const parsed = quotationEditSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }

    const next = { ...existing, ...parsed.data };
    const totalQuote = next.baseRate + next.fuelSurcharge + next.portCharges + next.margin;

    const updated = await prisma.quotation.update({
      where: { id: existing.id },
      data: { ...parsed.data, totalQuote },
    });
    res.json({ quotation: updated });
  })
);
