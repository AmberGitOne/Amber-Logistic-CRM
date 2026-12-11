import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";

export const notificationsRouter = Router();

/**
 * GET /api/notifications — the most recent activity items for the current
 * org, used to power the Topbar's notification bell dropdown. This is the
 * same ActivityItem data the dashboard's "Live Activity" feed uses, just
 * exposed as its own endpoint so the Topbar (present on every page) isn't
 * coupled to the heavier /api/dashboard aggregate query.
 */
notificationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const notifications = await prisma.activityItem.findMany({
      where: { organizationId },
      orderBy: { timestamp: "desc" },
      take: 20,
    });
    res.json({ notifications });
  })
);
