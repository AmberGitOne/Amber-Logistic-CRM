import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Seed lanes mirror the existing quotation seed data's routes, plus one catch-all default row. */
export async function seedRateCards(organizationId: string) {
  await prisma.rateCard.deleteMany({ where: { organizationId } });

  const data = [
    {
      origin: "Mumbai (Nhava Sheva)",
      destination: "Jebel Ali, Dubai",
      mode: "SEA" as const,
      containerType: "FT40" as const,
      baseRate: 68000,
      fuelSurchargePercent: 14,
      portCharges: 6400,
      marginPercent: 15,
      currency: "INR",
      transitDays: 7,
      notes: "Primary Mumbai -> UAE lane",
    },
    {
      origin: "Mumbai (Nhava Sheva)",
      destination: "Jebel Ali, Dubai",
      mode: "SEA" as const,
      containerType: "FT20" as const,
      baseRate: 42000,
      fuelSurchargePercent: 14,
      portCharges: 4200,
      marginPercent: 15,
      currency: "INR",
      transitDays: 7,
    },
    {
      origin: "Chennai",
      destination: "Singapore",
      mode: "SEA" as const,
      containerType: "FT20" as const,
      baseRate: 42000,
      fuelSurchargePercent: 12,
      portCharges: 3800,
      marginPercent: 17,
      currency: "INR",
      transitDays: 5,
    },
    {
      origin: "Mundra",
      destination: "Rotterdam",
      mode: "SEA" as const,
      containerType: "FT40_HC" as const,
      baseRate: 145000,
      fuelSurchargePercent: 14,
      portCharges: 12500,
      marginPercent: 16,
      currency: "INR",
      transitDays: 21,
      notes: "Temp-controlled pharma lane — verify reefer plug availability",
    },
    {
      origin: "Kolkata",
      destination: "Colombo",
      mode: "SEA" as const,
      containerType: "FT20" as const,
      baseRate: 21000,
      fuelSurchargePercent: 13,
      portCharges: 1900,
      marginPercent: 20,
      currency: "INR",
      transitDays: 4,
    },
    {
      // Catch-all fallback so the AI pipeline can still produce a rough
      // quote for lanes not explicitly seeded above, rather than always
      // landing on NEEDS_RATE_CARD.
      origin: "ANY",
      destination: "ANY",
      mode: "SEA" as const,
      containerType: null,
      baseRate: 55000,
      fuelSurchargePercent: 13,
      portCharges: 5000,
      marginPercent: 15,
      currency: "INR",
      transitDays: 10,
      notes: "Generic fallback rate — replace with real lane-specific pricing as it becomes available.",
    },
  ];

  for (const r of data) {
    await prisma.rateCard.create({ data: { organizationId, ...r } });
  }

  console.log(`✔ Seeded ${data.length} rate card rows`);
}
