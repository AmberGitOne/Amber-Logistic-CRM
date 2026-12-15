import { prisma } from "@/config/prisma";
import { HttpError } from "@/middleware/error-handler";
import { createLeadInputSchema, updateLeadInputSchema, type ListLeadsInput } from "./leads.schema";

export const leadsService = {
  /** List leads with filters and pagination */
  async list(params: ListLeadsInput, organizationId: string) {
    const { status, source, search, page = 1, limit = 50 } = params;

    const where: any = { organizationId };
    if (status) where.status = status;
    if (source) where.source = source;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { company: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
        { cargo: { contains: search, mode: "insensitive" } },
      ];
    }

    const [leads, total] = await prisma.$transaction([
      prisma.lead.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          emailThread: { select: { id: true, subject: true, fromEmail: true } },
          quotation: { select: { id: true, enquiryRef: true, status: true } },
        },
      }),
      prisma.lead.count({ where }),
    ]);

    return { leads, total, page, totalPages: Math.ceil(total / limit) };
  },

  /** Create a new lead */
  async create(data: { organizationId: string; body: unknown }, role: string) {
    // Admin check
    if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
      throw new HttpError(403, "Only admins can manage leads");
    }

    const parsed = createLeadInputSchema.safeParse(data.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }

    const lead = await prisma.lead.create({
      data: { organizationId: data.organizationId, ...parsed.data },
      include: {
        emailThread: { select: { id: true, subject: true } },
        quotation: { select: { id: true, enquiryRef: true } },
      },
    });

    return lead;
  },

  /** Update a lead */
  async update(id: string, data: { organizationId: string; body: unknown }, role: string) {
    if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
      throw new HttpError(403, "Only admins can manage leads");
    }

    const existing = await prisma.lead.findFirst({
      where: { id, organizationId: data.organizationId },
    });
    if (!existing) throw new HttpError(404, "Lead not found");

    const parsed = updateLeadInputSchema.safeParse(data.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }

    const lead = await prisma.lead.update({
      where: { id: existing.id },
      data: parsed.data,
      include: {
        emailThread: { select: { id: true, subject: true } },
        quotation: { select: { id: true, enquiryRef: true } },
      },
    });

    return lead;
  },

  /** Delete a lead */
  async delete(id: string, organizationId: string, role: string) {
    if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
      throw new HttpError(403, "Only admins can manage leads");
    }

    const existing = await prisma.lead.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new HttpError(404, "Lead not found");

    await prisma.lead.delete({ where: { id: existing.id } });

    return { success: true };
  },

  /** Create lead from email thread */
  async fromEmailThread(
    emailThreadId: string,
    organizationId: string,
    role: string
  ) {
    if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
      throw new HttpError(403, "Only admins can manage leads");
    }

    const thread = await prisma.emailThread.findFirst({
      where: { id: emailThreadId, organizationId },
      include: {
        aiQuotationRequest: {
          select: {
            isQuotationRequest: true,
            extractedOrigin: true,
            extractedDestination: true,
            extractedContainers: true,
            extractedContainerType: true,
            extractedMode: true,
            extractedCargo: true,
            extractedIncoterms: true,
            extractedTargetShipmentDate: true,
            classificationReason: true,
          },
        },
      },
    });
    if (!thread) throw new HttpError(404, "Email thread not found");

    const aiRequest = thread.aiQuotationRequest;
    if (!aiRequest || !aiRequest.isQuotationRequest) {
      throw new HttpError(400, "This thread is not a quotation request");
    }

    const existingLead = await prisma.lead.findFirst({
      where: { emailThreadId, organizationId },
    });
    if (existingLead) {
      throw new HttpError(409, "A lead already exists for this thread");
    }

    const lead = await prisma.lead.create({
      data: {
        organizationId,
        source: "EMAIL",
        emailThreadId,
        name: thread.fromName ?? thread.fromEmail,
        email: thread.fromEmail,
        origin: aiRequest.extractedOrigin,
        destination: aiRequest.extractedDestination,
        containers: aiRequest.extractedContainers,
        containerType: aiRequest.extractedContainerType,
        mode: aiRequest.extractedMode,
        cargo: aiRequest.extractedCargo,
        incoterms: aiRequest.extractedIncoterms,
        targetShipmentDate: aiRequest.extractedTargetShipmentDate,
        status: "NEW",
        notes: aiRequest.classificationReason ?? "Auto-created from email.",
      },
      include: {
        emailThread: { select: { id: true, subject: true } },
        quotation: { select: { id: true, enquiryRef: true } },
      },
    });

    return lead;
  },
};