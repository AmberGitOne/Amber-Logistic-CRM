import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";

export const detentionRouter = Router();

/** GET /api/detention — all detention/demurrage cases for the current org */
detentionRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const detentionCases = await prisma.detentionCase.findMany({
      where: { organizationId },
      orderBy: { gateInDate: "desc" },
    });
    res.json({ detentionCases });
  })
);

/** PATCH /api/detention/:id/status — advance a case's recovery status */
detentionRouter.patch(
  "/:id/status",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const { status } = req.body as { status?: string };
    const existing = await prisma.detentionCase.findFirst({
      where: { id: String(req.params.id), organizationId },
    });
    if (!existing) throw new HttpError(404, "Detention case not found");
    if (!status) throw new HttpError(400, "status is required");

    const updated = await prisma.detentionCase.update({
      where: { id: existing.id },
      data: { status: status as never },
    });
    res.json({ detentionCase: updated });
  })
);
