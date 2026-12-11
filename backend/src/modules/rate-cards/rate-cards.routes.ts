import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";
import { rateCardInputSchema, updateRateCardInputSchema } from "@/modules/rate-cards/rate-cards.schema";

export const rateCardsRouter = Router();

function assertCanEdit(role: string) {
  if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
    throw new HttpError(403, "Only admins can manage the rate card");
  }
}

/** GET /api/rate-cards — every pricing rule for the current org, newest-edited first. */
rateCardsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const rateCards = await prisma.rateCard.findMany({
      where: { organizationId },
      orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
    });
    res.json({ rateCards });
  })
);

/** POST /api/rate-cards — add a new pricing rule (ADMIN / DEVELOPER_ADMIN only). */
rateCardsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;
    assertCanEdit(role);

    const parsed = rateCardInputSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }

    const rateCard = await prisma.rateCard.create({
      data: { organizationId, ...parsed.data },
    });
    res.status(201).json({ rateCard });
  })
);

/** PATCH /api/rate-cards/:id — edit an existing pricing rule. */
rateCardsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;
    assertCanEdit(role);

    const existing = await prisma.rateCard.findFirst({
      where: { id: String(req.params.id), organizationId },
    });
    if (!existing) throw new HttpError(404, "Rate card row not found");

    const parsed = updateRateCardInputSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }

    const updated = await prisma.rateCard.update({
      where: { id: existing.id },
      data: parsed.data,
    });
    res.json({ rateCard: updated });
  })
);

/** DELETE /api/rate-cards/:id — remove a pricing rule. */
rateCardsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;
    assertCanEdit(role);

    const existing = await prisma.rateCard.findFirst({
      where: { id: String(req.params.id), organizationId },
    });
    if (!existing) throw new HttpError(404, "Rate card row not found");

    await prisma.rateCard.delete({ where: { id: existing.id } });
    res.json({ success: true });
  })
);
