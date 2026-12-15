import { prisma } from "./client";

/**
 * Mirrors frontend/src/lib/mock/quotations.ts
 *
 * `enquiryRef` is globally unique across all organizations, so a `tag` must
 * be passed when seeding any organization other than the original demo one
 * — otherwise this collides with org_demo_samudra's own ENQ-102xx rows.
 */
export async function seedQuotations(organizationId: string, tag?: string) {
  await prisma.quotation.deleteMany({ where: { organizationId } });

  const data = [
    {
      enquiryRef: "ENQ-10234",
      customerName: "Al Habtoor Trading LLC",
      channel: "WHATSAPP" as const,
      origin: "Mumbai (Nhava Sheva)",
      destination: "Jebel Ali, Dubai",
      containers: 10,
      containerType: "FT40" as const,
      cargo: "Textiles & garments",
      receivedAt: new Date("2026-12-02T05:12:00Z"),
      status: "PENDING_APPROVAL" as const,
      aiConfidence: 94,
      baseRate: 68000,
      fuelSurcharge: 9200,
      portCharges: 6400,
      margin: 14000,
      totalQuote: 975000,
      respondTimeMinutes: 7,
      salesRep: "Priya Nair",
    },
    {
      enquiryRef: "ENQ-10233",
      customerName: "Oceanic Imports Pvt Ltd",
      channel: "EMAIL" as const,
      origin: "Chennai",
      destination: "Singapore",
      containers: 4,
      containerType: "FT20" as const,
      cargo: "Auto parts",
      receivedAt: new Date("2026-12-02T04:40:00Z"),
      status: "SENT" as const,
      aiConfidence: 91,
      baseRate: 42000,
      fuelSurcharge: 5200,
      portCharges: 3800,
      margin: 7000,
      totalQuote: 232000,
      respondTimeMinutes: 9,
      salesRep: "Arjun Singh",
    },
    {
      enquiryRef: "ENQ-10232",
      customerName: "Zenith Pharma Exports",
      channel: "WHATSAPP" as const,
      origin: "Mundra",
      destination: "Rotterdam",
      containers: 6,
      containerType: "FT40_HC" as const,
      cargo: "Pharmaceuticals (temp-controlled)",
      receivedAt: new Date("2026-12-02T03:55:00Z"),
      status: "AI_DRAFTING" as const,
      aiConfidence: 78,
      baseRate: 145000,
      fuelSurcharge: 21000,
      portCharges: 12500,
      margin: 28000,
      totalQuote: 1267000,
      salesRep: "Priya Nair",
    },
    {
      enquiryRef: "ENQ-10231",
      customerName: "BlueWave Logistics Co.",
      channel: "EMAIL" as const,
      origin: "Mumbai (Nhava Sheva)",
      destination: "Jebel Ali, Dubai",
      containers: 10,
      containerType: "FT40" as const,
      cargo: "Electronics",
      receivedAt: new Date("2026-12-01T10:15:00Z"),
      status: "LOST" as const,
      aiConfidence: 88,
      baseRate: 68000,
      fuelSurcharge: 9200,
      portCharges: 6400,
      margin: 14000,
      totalQuote: 975000,
      respondTimeMinutes: 45,
      competitorBeatUs: true,
      salesRep: "Rohit Deshmukh",
    },
    {
      enquiryRef: "ENQ-10230",
      customerName: "Nile Star Trading",
      channel: "WHATSAPP" as const,
      origin: "Nhava Sheva",
      destination: "Jebel Ali, Dubai",
      containers: 8,
      containerType: "FT40" as const,
      cargo: "Machinery parts",
      receivedAt: new Date("2026-12-01T08:30:00Z"),
      status: "WON" as const,
      aiConfidence: 96,
      baseRate: 67000,
      fuelSurcharge: 9000,
      portCharges: 6100,
      margin: 13500,
      totalQuote: 764800,
      respondTimeMinutes: 8,
      salesRep: "Arjun Singh",
    },
    {
      enquiryRef: "ENQ-10229",
      customerName: "Falcon Freight Partners",
      channel: "EMAIL" as const,
      origin: "Kolkata",
      destination: "Colombo",
      containers: 3,
      containerType: "FT20" as const,
      cargo: "Tea & spices",
      receivedAt: new Date("2026-12-01T06:05:00Z"),
      status: "WON" as const,
      aiConfidence: 93,
      baseRate: 21000,
      fuelSurcharge: 2800,
      portCharges: 1900,
      margin: 4200,
      totalQuote: 89700,
      respondTimeMinutes: 6,
      salesRep: "Rohit Deshmukh",
    },
  ];

  for (const q of data) {
    const enquiryRef = tag ? `${q.enquiryRef}-${tag}` : q.enquiryRef;
    await prisma.quotation.create({ data: { organizationId, ...q, enquiryRef } });
  }

  console.log(`✔ Seeded ${data.length} quotations`);
}
