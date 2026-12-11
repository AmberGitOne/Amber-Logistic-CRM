import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";

export const customersRouter = Router();

/** GET /api/customers — all customers + weekly volume trend for the current org */
customersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const customers = await prisma.customer.findMany({
      where: { organizationId },
      include: { weeklyVolumes: true },
      orderBy: { changePercent: "asc" },
    });
    res.json({ customers });
  })
);
