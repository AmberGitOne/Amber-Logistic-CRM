import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";
import {
  createShipmentInputSchema,
  updateShipmentInputSchema,
  advanceMilestoneInputSchema,
  MILESTONE_ORDER,
  MILESTONE_LABELS,
} from "@/modules/tracking/tracking.schema";
import {
  sendWhatsappMessage,
  WhatsappNotConfiguredError,
  WhatsappSendError,
} from "@/modules/tracking/whatsapp.service";

export const trackingRouter = Router();

function assertCanEdit(role: string) {
  if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
    throw new HttpError(403, "Only admins can manage shipments");
  }
}

/** GET /api/tracking — all shipments + milestone timelines for the current org */
trackingRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const shipments = await prisma.shipment.findMany({
      where: { organizationId },
      include: { milestones: { orderBy: { sortOrder: "asc" } } },
      orderBy: { eta: "asc" },
    });
    res.json({ shipments });
  })
);

/** POST /api/tracking — register a new shipment / active order, with a full standard milestone timeline. */
trackingRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;
    assertCanEdit(role);

    const parsed = createShipmentInputSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }
    const input = parsed.data;

    const reference = input.reference.toUpperCase();
    const existing = await prisma.shipment.findUnique({ where: { reference } });
    if (existing) throw new HttpError(409, `A shipment with reference "${reference}" already exists`);

    const shipment = await prisma.shipment.create({
      data: {
        organizationId,
        customerId: input.customerId || undefined,
        reference,
        customerName: input.customerName,
        customerPhone: input.customerPhone || null,
        origin: input.origin,
        destination: input.destination,
        containers: input.containers,
        containerType: input.containerType,
        mode: input.mode,
        eta: input.eta,
        value: input.value,
        currentMilestone: "BOOKED",
        milestones: {
          create: MILESTONE_ORDER.map((milestone, i) => ({
            milestone,
            label: MILESTONE_LABELS[milestone],
            sortOrder: i,
            completed: i === 0,
            timestamp: i === 0 ? new Date() : null,
          })),
        },
      },
      include: { milestones: { orderBy: { sortOrder: "asc" } } },
    });

    await prisma.activityItem.create({
      data: {
        organizationId,
        type: "TRACKING",
        message: `Shipment ${shipment.reference} registered (${shipment.origin} → ${shipment.destination})`,
      },
    });

    res.status(201).json({ shipment });
  })
);

/** PATCH /api/tracking/:id — edit an existing shipment's basic details (customer, phone, route, ETA...). */
trackingRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;
    assertCanEdit(role);

    const existing = await prisma.shipment.findFirst({
      where: { id: String(req.params.id), organizationId },
    });
    if (!existing) throw new HttpError(404, "Shipment not found");

    const parsed = updateShipmentInputSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }
    const { customerId, customerPhone, ...rest } = parsed.data;

    const updated = await prisma.shipment.update({
      where: { id: existing.id },
      data: {
        ...rest,
        ...(customerPhone !== undefined ? { customerPhone: customerPhone || null } : {}),
        ...(customerId !== undefined ? { customerId: customerId || null } : {}),
      },
      include: { milestones: { orderBy: { sortOrder: "asc" } } },
    });
    res.json({ shipment: updated });
  })
);

/**
 * POST /api/tracking/:id/notify-whatsapp — sends the current milestone
 * status to the customer's WhatsApp number on file, via the org's
 * configured WhatsApp Business integration (Settings → Integrations).
 */
trackingRouter.post(
  "/:id/notify-whatsapp",
  asyncHandler(async (req, res) => {
    const { organizationId } = req.session!;

    const shipment = await prisma.shipment.findFirst({
      where: { id: String(req.params.id), organizationId },
      include: { milestones: { orderBy: { sortOrder: "asc" } } },
    });
    if (!shipment) throw new HttpError(404, "Shipment not found");

    if (!shipment.customerPhone) {
      throw new HttpError(
        400,
        "No WhatsApp number is on file for this shipment. Edit the shipment to add one first."
      );
    }

    const lastCompleted = [...shipment.milestones].reverse().find((m) => m.completed);
    const statusLine = lastCompleted ? lastCompleted.label : MILESTONE_LABELS.BOOKED;
    const lines = [
      `📦 Shipment Update — ${shipment.reference}`,
      `${shipment.origin} → ${shipment.destination}`,
      `Status: ${statusLine}`,
    ];
    if (shipment.hasException && shipment.exceptionNote) {
      lines.push(`⚠️ ${shipment.exceptionNote}`);
    }
    const message = lines.join("\n");

    try {
      await sendWhatsappMessage(organizationId, shipment.customerPhone, message);
    } catch (err) {
      if (err instanceof WhatsappNotConfiguredError || err instanceof WhatsappSendError) {
        throw new HttpError(400, err.message);
      }
      throw err;
    }

    const updated = await prisma.shipment.update({
      where: { id: shipment.id },
      data: { lastWhatsappSentAt: new Date() },
      include: { milestones: { orderBy: { sortOrder: "asc" } } },
    });

    await prisma.activityItem.create({
      data: {
        organizationId,
        type: "TRACKING",
        message: `WhatsApp update sent to ${shipment.customerName} for ${shipment.reference}`,
      },
    });

    res.json({ shipment: updated });
  })
);

/**
 * PATCH /api/tracking/:id/milestone — advance a shipment's status. Marks
 * every milestone up to and including the chosen one as completed (so the
 * executive just picks the shipment's current real-world status and the
 * whole timeline up to that point fills in correctly, same as a real
 * carrier tracking page), and optionally records an exception note.
 */
trackingRouter.patch(
  "/:id/milestone",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;
    assertCanEdit(role);

    const existing = await prisma.shipment.findFirst({
      where: { id: String(req.params.id), organizationId },
      include: { milestones: { orderBy: { sortOrder: "asc" } } },
    });
    if (!existing) throw new HttpError(404, "Shipment not found");

    const parsed = advanceMilestoneInputSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }
    const { milestone, timestamp, exceptionNote } = parsed.data;

    const targetIndex = MILESTONE_ORDER.indexOf(milestone);
    const when = timestamp ?? new Date();

    await prisma.$transaction(
      existing.milestones.map((m) => {
        const i = MILESTONE_ORDER.indexOf(m.milestone);
        const isTarget = i === targetIndex;
        return prisma.milestoneEvent.update({
          where: { id: m.id },
          data: {
            completed: i <= targetIndex,
            timestamp: i <= targetIndex ? (i === targetIndex ? when : m.timestamp ?? when) : null,
            exception: isTarget ? exceptionNote || null : i < targetIndex ? m.exception : null,
          },
        });
      })
    );

    const updated = await prisma.shipment.update({
      where: { id: existing.id },
      data: {
        currentMilestone: milestone,
        hasException: Boolean(exceptionNote),
        exceptionNote: exceptionNote || null,
      },
      include: { milestones: { orderBy: { sortOrder: "asc" } } },
    });

    await prisma.activityItem.create({
      data: {
        organizationId,
        type: "TRACKING",
        message: `${updated.reference}: ${MILESTONE_LABELS[milestone]}${
          exceptionNote ? ` — ⚠ ${exceptionNote}` : ""
        }`,
      },
    });

    res.json({ shipment: updated });
  })
);
