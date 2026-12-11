import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";

export const podRouter = Router();

/** GET /api/pod — all POD records for the current org */
podRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const podRecords = await prisma.podRecord.findMany({
      where: { organizationId },
      orderBy: { deliveredAt: "desc" },
    });
    res.json({ podRecords });
  })
);

/** PATCH /api/pod/:id/invoice — mark a verified POD as invoiced */
podRouter.patch(
  "/:id/invoice",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const existing = await prisma.podRecord.findFirst({
      where: { id: String(req.params.id), organizationId },
    });
    if (!existing) throw new HttpError(404, "POD record not found");

    const updated = await prisma.podRecord.update({
      where: { id: existing.id },
      data: { status: "INVOICED" },
    });
    res.json({ podRecord: updated });
  })
);
