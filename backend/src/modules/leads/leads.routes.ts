import { Router } from "express";
import { leadsService } from "./leads.service";
import { listLeadsInputSchema } from "./leads.schema";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";

// Auth is applied where this router is mounted (see app.ts), so req.session
// is always set here.
export const leadsRouter = Router();

/** GET /api/leads — list leads with filters and pagination */
leadsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { organizationId } = req.session!;

    const parsed = listLeadsInputSchema.safeParse(req.query);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid query");
    }

    const result = await leadsService.list(parsed.data, organizationId);

    res.json(result);
  })
);

/** POST /api/leads — create a new lead */
leadsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;

    const result = await leadsService.create(
      { organizationId, body: req.body },
      role
    );

    res.status(201).json(result);
  })
);

/** PATCH /api/leads/:id — update a lead */
leadsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;

    const result = await leadsService.update(
      String(req.params.id),
      { organizationId, body: req.body },
      role
    );

    res.json(result);
  })
);

/** DELETE /api/leads/:id — delete a lead */
leadsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;

    await leadsService.delete(String(req.params.id), organizationId, role);

    res.json({ success: true });
  })
);

/**
 * POST /api/leads/from-email-thread/:emailThreadId — create a lead from an
 * AI-analyzed email thread (AiQuotationRequest). Copies extracted shipment
 * details into the lead so the sales team can follow up.
 */
leadsRouter.post(
  "/from-email-thread/:emailThreadId",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;

    const result = await leadsService.fromEmailThread(
      String(req.params.emailThreadId),
      organizationId,
      role
    );

    res.status(201).json(result);
  })
);