import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Mirrors frontend/src/lib/mock/pod.ts */
export async function seedPod(organizationId: string) {
  await prisma.podRecord.deleteMany({ where: { organizationId } });

  const data = [
    {
      shipmentRef: "MUM-PUN-55102",
      customerName: "Shree Balaji Distributors",
      driver: "Ramesh Yadav",
      route: "Mumbai -> Pune",
      deliveredAt: new Date("2026-12-02T07:45:00Z"),
      status: "PROCESSING_OCR" as const,
      ocrConfidence: 0,
      signaturePresent: false,
      stampPresent: false,
      invoiceAmount: 48500,
      daysToInvoice: 0,
    },
    {
      shipmentRef: "MUM-PUN-55098",
      customerName: "Garuda Retail Pvt Ltd",
      driver: "Suresh Pawar",
      route: "Mumbai -> Pune",
      deliveredAt: new Date("2026-12-01T16:20:00Z"),
      status: "NEEDS_RETAKE" as const,
      ocrConfidence: 41,
      signaturePresent: true,
      stampPresent: false,
      invoiceAmount: 32000,
      daysToInvoice: 0,
    },
    {
      shipmentRef: "NSK-NGP-55081",
      customerName: "Vishal Agro Foods",
      driver: "Ajay Kumar",
      route: "Nashik -> Nagpur",
      deliveredAt: new Date("2026-12-01T11:00:00Z"),
      status: "VERIFIED" as const,
      ocrConfidence: 97,
      signaturePresent: true,
      stampPresent: true,
      invoiceAmount: 61200,
      daysToInvoice: 0,
    },
    {
      shipmentRef: "MUM-AHD-55077",
      customerName: "Patel Hardware Traders",
      driver: "Vikram Singh",
      route: "Mumbai -> Ahmedabad",
      deliveredAt: new Date("2026-11-30T09:30:00Z"),
      status: "INVOICED" as const,
      ocrConfidence: 99,
      signaturePresent: true,
      stampPresent: true,
      invoiceAmount: 94700,
      daysToInvoice: 1,
    },
    {
      shipmentRef: "DEL-JAI-55060",
      customerName: "Rajdhani Textiles",
      driver: "Mohan Lal",
      route: "Delhi -> Jaipur",
      deliveredAt: new Date("2026-11-29T14:15:00Z"),
      status: "INVOICED" as const,
      ocrConfidence: 95,
      signaturePresent: true,
      stampPresent: true,
      invoiceAmount: 27850,
      daysToInvoice: 1,
    },
    {
      shipmentRef: "BLR-CHN-55044",
      customerName: "Southern Spares Co.",
      driver: "Karthik Reddy",
      route: "Bengaluru -> Chennai",
      deliveredAt: new Date("2026-11-28T18:40:00Z"),
      status: "AWAITING_PHOTO" as const,
      ocrConfidence: 0,
      signaturePresent: false,
      stampPresent: false,
      invoiceAmount: 55300,
      daysToInvoice: 0,
    },
  ];

  for (const p of data) {
    await prisma.podRecord.create({ data: { organizationId, ...p } });
  }

  console.log(`✔ Seeded ${data.length} POD records`);
}
