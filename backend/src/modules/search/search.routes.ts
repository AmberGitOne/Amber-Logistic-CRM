import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";

export const searchRouter = Router();

export interface SearchResult {
  id: string;
  module:
    | "quotation"
    | "shipment"
    | "pod"
    | "detention"
    | "audit"
    | "customer";
  title: string;
  subtitle: string;
  href: string;
}

const MIN_QUERY_LENGTH = 2;
const RESULTS_PER_MODULE = 5;

/**
 * GET /api/search?q=... — a single global search across every CRM module
 * (quotations, shipments, POD, detention, carrier audits, customers),
 * used by the Topbar's search dropdown. Runs one `findMany` per module in
 * parallel with a small `take` each, rather than one giant query, since
 * each module searches different columns and needs its own result shape.
 */
searchRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const q = String(req.query.q ?? "").trim();

    if (q.length < MIN_QUERY_LENGTH) {
      return res.json({ results: [] });
    }

    const [quotations, shipments, podRecords, detentionCases, audits, customers] =
      await Promise.all([
        prisma.quotation.findMany({
          where: {
            organizationId,
            OR: [
              { enquiryRef: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { origin: { contains: q, mode: "insensitive" } },
              { destination: { contains: q, mode: "insensitive" } },
            ],
          },
          take: RESULTS_PER_MODULE,
          orderBy: { receivedAt: "desc" },
        }),
        prisma.shipment.findMany({
          where: {
            organizationId,
            OR: [
              { reference: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { origin: { contains: q, mode: "insensitive" } },
              { destination: { contains: q, mode: "insensitive" } },
            ],
          },
          take: RESULTS_PER_MODULE,
          orderBy: { eta: "asc" },
        }),
        prisma.podRecord.findMany({
          where: {
            organizationId,
            OR: [
              { shipmentRef: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { driver: { contains: q, mode: "insensitive" } },
            ],
          },
          take: RESULTS_PER_MODULE,
          orderBy: { deliveredAt: "desc" },
        }),
        prisma.detentionCase.findMany({
          where: {
            organizationId,
            OR: [
              { containerNo: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { port: { contains: q, mode: "insensitive" } },
            ],
          },
          take: RESULTS_PER_MODULE,
          orderBy: { gateInDate: "desc" },
        }),
        prisma.carrierInvoiceAudit.findMany({
          where: {
            organizationId,
            OR: [
              { bookingRef: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { carrier: { contains: q, mode: "insensitive" } },
            ],
          },
          take: RESULTS_PER_MODULE,
          orderBy: { receivedAt: "desc" },
        }),
        prisma.customer.findMany({
          where: { organizationId, name: { contains: q, mode: "insensitive" } },
          take: RESULTS_PER_MODULE,
          orderBy: { name: "asc" },
        }),
      ]);

    const results: SearchResult[] = [
      ...quotations.map((x) => ({
        id: x.id,
        module: "quotation" as const,
        title: `${x.enquiryRef} · ${x.customerName}`,
        subtitle: `${x.origin} → ${x.destination}`,
        href: "/quotations",
      })),
      ...shipments.map((x) => ({
        id: x.id,
        module: "shipment" as const,
        title: `${x.reference} · ${x.customerName}`,
        subtitle: `${x.origin} → ${x.destination}`,
        href: "/tracking",
      })),
      ...podRecords.map((x) => ({
        id: x.id,
        module: "pod" as const,
        title: `${x.shipmentRef} · ${x.customerName}`,
        subtitle: `Driver: ${x.driver} · ${x.route}`,
        href: "/pod",
      })),
      ...detentionCases.map((x) => ({
        id: x.id,
        module: "detention" as const,
        title: `${x.containerNo} · ${x.customerName}`,
        subtitle: `${x.port} · ${x.shippingLine}`,
        href: "/detention",
      })),
      ...audits.map((x) => ({
        id: x.id,
        module: "audit" as const,
        title: `${x.bookingRef} · ${x.customerName}`,
        subtitle: x.carrier,
        href: "/invoice-audit",
      })),
      ...customers.map((x) => ({
        id: x.id,
        module: "customer" as const,
        title: x.name,
        subtitle: `${x.accountOwner} · ${x.risk.toLowerCase().replace("_", " ")}`,
        href: "/customers",
      })),
    ];

    res.json({ results });
  })
);
