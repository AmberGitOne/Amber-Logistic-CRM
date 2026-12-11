import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";
import { updateSettingsSchema } from "@/modules/settings/settings.schema";

export const settingsRouter = Router();

/** GET /api/settings — the current org's company profile / workspace settings */
settingsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;

    const org = await prisma.organization.findUnique({ where: { id: organizationId } });
    if (!org) throw new HttpError(404, "Organization not found");

    res.json({
      organization: {
        id: org.id,
        name: org.name,
        gstin: org.gstin,
        primaryPort: org.primaryPort,
        defaultMarginPercent: org.defaultMarginPercent,
        detentionAlertHours: org.detentionAlertHours,
        churnAlertThresholdPercent: org.churnAlertThresholdPercent,
      },
    });
  })
);

/**
 * PATCH /api/settings — update the current org's company profile.
 * Restricted to ADMIN / DEVELOPER_ADMIN roles.
 */
settingsRouter.patch(
  "/",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;

    if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
      throw new HttpError(403, "Only admins can update workspace settings");
    }

    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }

    const updated = await prisma.organization.update({
      where: { id: organizationId },
      data: parsed.data,
    });

    res.json({
      organization: {
        id: updated.id,
        name: updated.name,
        gstin: updated.gstin,
        primaryPort: updated.primaryPort,
        defaultMarginPercent: updated.defaultMarginPercent,
        detentionAlertHours: updated.detentionAlertHours,
        churnAlertThresholdPercent: updated.churnAlertThresholdPercent,
      },
    });
  })
);
