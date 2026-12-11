import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Mirrors frontend/src/lib/mock/audit.ts — the ₹1,00,000 vs ₹1,15,000 example included */
export async function seedAudits(organizationId: string) {
  await prisma.carrierInvoiceAudit.deleteMany({ where: { organizationId } });

  const data = [
    {
      carrier: "Maersk",
      bookingRef: "BK-2210987",
      customerName: "Al Habtoor Trading LLC",
      quotedAmount: 100000,
      invoicedAmount: 115000,
      difference: 15000,
      flags: ["DETENTION", "HANDLING"] as const,
      status: "PENDING_REVIEW" as const,
      receivedAt: new Date("2026-12-02T06:00:00Z"),
    },
    {
      carrier: "MSC",
      bookingRef: "BK-2210965",
      customerName: "Nile Star Trading",
      quotedAmount: 764800,
      invoicedAmount: 764800,
      difference: 0,
      flags: ["NONE"] as const,
      status: "APPROVED" as const,
      receivedAt: new Date("2026-12-01T09:00:00Z"),
    },
    {
      carrier: "CMA CGM",
      bookingRef: "BK-2210940",
      customerName: "Oceanic Imports Pvt Ltd",
      quotedAmount: 232000,
      invoicedAmount: 248500,
      difference: 16500,
      flags: ["PORT_FEE", "FX"] as const,
      status: "DISPUTED" as const,
      receivedAt: new Date("2026-11-30T14:00:00Z"),
    },
    {
      carrier: "Hapag-Lloyd",
      bookingRef: "BK-2210921",
      customerName: "Zenith Pharma Exports",
      quotedAmount: 1267000,
      invoicedAmount: 1291000,
      difference: 24000,
      flags: ["DETENTION"] as const,
      status: "PENDING_REVIEW" as const,
      receivedAt: new Date("2026-11-29T11:30:00Z"),
    },
    {
      carrier: "APL",
      bookingRef: "BK-2210888",
      customerName: "BlueWave Logistics Co.",
      quotedAmount: 975000,
      invoicedAmount: 980200,
      difference: 5200,
      flags: ["HANDLING"] as const,
      status: "APPROVED" as const,
      receivedAt: new Date("2026-11-26T08:45:00Z"),
    },
  ];

  for (const a of data) {
    await prisma.carrierInvoiceAudit.create({
      data: { organizationId, ...a, flags: [...a.flags] },
    });
  }

  console.log(`✔ Seeded ${data.length} carrier invoice audits`);
}
