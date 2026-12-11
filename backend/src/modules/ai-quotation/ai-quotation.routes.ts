import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";
import { analyzeThread } from "@/modules/ai-quotation/ai-quotation.service";

export const aiQuotationRouter = Router();

/** GET /api/ai-quotation/threads/:emailThreadId — full classification + extraction detail for the inbox reading pane panel. */
aiQuotationRouter.get(
  "/threads/:emailThreadId",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const emailThreadId = String(req.params.emailThreadId);

    const thread = await prisma.emailThread.findFirst({ where: { id: emailThreadId, organizationId } });
    if (!thread) throw new HttpError(404, "Email thread not found");

    const request = await prisma.aiQuotationRequest.findUnique({
      where: { emailThreadId },
      include: {
        matchedRateCard: true,
        quotation: { select: { id: true, enquiryRef: true, status: true, totalQuote: true } },
      },
    });

    res.json({ aiQuotationRequest: request });
  })
);

/** POST /api/ai-quotation/threads/:emailThreadId/retry — re-run classification/extraction (e.g. after adding a missing rate card row, or if it previously FAILED). */
aiQuotationRouter.post(
  "/threads/:emailThreadId/retry",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const emailThreadId = String(req.params.emailThreadId);

    const thread = await prisma.emailThread.findFirst({ where: { id: emailThreadId, organizationId } });
    if (!thread) throw new HttpError(404, "Email thread not found");

    await analyzeThread(organizationId, emailThreadId);

    const request = await prisma.aiQuotationRequest.findUnique({
      where: { emailThreadId },
      include: {
        matchedRateCard: true,
        quotation: { select: { id: true, enquiryRef: true, status: true, totalQuote: true } },
      },
    });
    res.json({ aiQuotationRequest: request });
  })
);
