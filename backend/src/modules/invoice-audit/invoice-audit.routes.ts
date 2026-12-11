import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";

export const invoiceAuditRouter = Router();

/** GET /api/invoice-audit — all carrier invoice audits for the current org */
invoiceAuditRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const audits = await prisma.carrierInvoiceAudit.findMany({
      where: { organizationId },
      orderBy: { receivedAt: "desc" },
    });
    res.json({ audits });
  })
);

/** PATCH /api/invoice-audit/:id/decision — approve or dispute an audit */
invoiceAuditRouter.patch(
  "/:id/decision",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const { status } = req.body as { status?: "APPROVED" | "DISPUTED" };
    const existing = await prisma.carrierInvoiceAudit.findFirst({
      where: { id: String(req.params.id), organizationId },
    });
    if (!existing) throw new HttpError(404, "Audit not found");
    if (!status) throw new HttpError(400, "status is required");

    const updated = await prisma.carrierInvoiceAudit.update({
      where: { id: existing.id },
      data: { status },
    });
    res.json({ audit: updated });
  })
);
