import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Mirrors frontend/src/lib/mock/customers.ts — including the canonical
 * "ABC Exports" churn example (20 -> 15 -> 10 -> 5 shipments/week). */
export async function seedCustomers(organizationId: string) {
  await prisma.weeklyVolume.deleteMany({
    where: { customer: { organizationId } },
  });
  await prisma.customer.deleteMany({ where: { organizationId } });

  const data = [
    {
      name: "ABC Exports Pvt Ltd",
      tier: "ENTERPRISE" as const,
      accountOwner: "Priya Nair",
      baselineVolume: 20,
      currentVolume: 5,
      changePercent: -75,
      risk: "CRITICAL" as const,
      lastContact: new Date("2026-11-18"),
      monthlyRevenue: 1850000,
      openComplaints: 2,
      weeks: [20, 15, 10, 5],
    },
    {
      name: "Al Habtoor Trading LLC",
      tier: "ENTERPRISE" as const,
      accountOwner: "Priya Nair",
      baselineVolume: 12,
      currentVolume: 13,
      changePercent: 8,
      risk: "HEALTHY" as const,
      lastContact: new Date("2026-11-29"),
      monthlyRevenue: 2340000,
      openComplaints: 0,
      weeks: [12, 11, 14, 13],
    },
    {
      name: "Oceanic Imports Pvt Ltd",
      tier: "MID_MARKET" as const,
      accountOwner: "Arjun Singh",
      baselineVolume: 9,
      currentVolume: 7,
      changePercent: -22,
      risk: "WATCH" as const,
      lastContact: new Date("2026-11-27"),
      monthlyRevenue: 720000,
      openComplaints: 1,
      weeks: [9, 9, 8, 7],
    },
    {
      name: "Zenith Pharma Exports",
      tier: "ENTERPRISE" as const,
      accountOwner: "Priya Nair",
      baselineVolume: 6,
      currentVolume: 6,
      changePercent: 0,
      risk: "HEALTHY" as const,
      lastContact: new Date("2026-12-01"),
      monthlyRevenue: 3100000,
      openComplaints: 0,
      weeks: [6, 5, 6, 6],
    },
    {
      name: "BlueWave Logistics Co.",
      tier: "MID_MARKET" as const,
      accountOwner: "Rohit Deshmukh",
      baselineVolume: 10,
      currentVolume: 8,
      changePercent: -20,
      risk: "WATCH" as const,
      lastContact: new Date("2026-11-25"),
      monthlyRevenue: 540000,
      openComplaints: 1,
      weeks: [10, 10, 9, 8],
    },
    {
      name: "Nile Star Trading",
      tier: "MID_MARKET" as const,
      accountOwner: "Arjun Singh",
      baselineVolume: 8,
      currentVolume: 9,
      changePercent: 12,
      risk: "HEALTHY" as const,
      lastContact: new Date("2026-11-30"),
      monthlyRevenue: 610000,
      openComplaints: 0,
      weeks: [8, 8, 9, 9],
    },
    {
      name: "Falcon Freight Partners",
      tier: "SMB" as const,
      accountOwner: "Rohit Deshmukh",
      baselineVolume: 4,
      currentVolume: 3,
      changePercent: -25,
      risk: "WATCH" as const,
      lastContact: new Date("2026-11-20"),
      monthlyRevenue: 195000,
      openComplaints: 0,
      weeks: [4, 4, 3, 3],
    },
  ];

  for (const c of data) {
    await prisma.customer.create({
      data: {
        organizationId,
        name: c.name,
        tier: c.tier,
        accountOwner: c.accountOwner,
        baselineVolume: c.baselineVolume,
        currentVolume: c.currentVolume,
        changePercent: c.changePercent,
        risk: c.risk,
        lastContact: c.lastContact,
        monthlyRevenue: c.monthlyRevenue,
        openComplaints: c.openComplaints,
        weeklyVolumes: {
          create: c.weeks.map((shipments, i) => ({
            week: `W${i + 1}`,
            shipments,
          })),
        },
      },
    });
  }

  console.log(`✔ Seeded ${data.length} customers`);
}
