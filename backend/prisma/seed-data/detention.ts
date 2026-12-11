import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Mirrors frontend/src/lib/mock/detention.ts — the ₹15,000 example included */
export async function seedDetention(organizationId: string) {
  await prisma.detentionCase.deleteMany({ where: { organizationId } });

  const data = [
    {
      containerNo: "MSKU-2201147",
      customerName: "Al Habtoor Trading LLC",
      port: "Jebel Ali, Dubai",
      shippingLine: "Maersk",
      gateInDate: new Date("2026-11-26"),
      freeDays: 5,
      freeTimeExpiresAt: new Date("2026-12-01"),
      daysUsed: 8,
      dailyRate: 5000,
      extraCharge: 15000,
      status: "CUSTOMER_APPROVED" as const,
    },
    {
      containerNo: "TCLU-9983201",
      customerName: "Oceanic Imports Pvt Ltd",
      port: "Chennai Port",
      shippingLine: "CMA CGM",
      gateInDate: new Date("2026-11-29"),
      freeDays: 4,
      freeTimeExpiresAt: new Date("2026-12-03"),
      daysUsed: 3,
      dailyRate: 4200,
      extraCharge: 0,
      status: "WITHIN_FREE_TIME" as const,
    },
    {
      containerNo: "HLXU-4412098",
      customerName: "Zenith Pharma Exports",
      port: "Mundra Port",
      shippingLine: "Hapag-Lloyd",
      gateInDate: new Date("2026-11-24"),
      freeDays: 6,
      freeTimeExpiresAt: new Date("2026-11-30"),
      daysUsed: 10,
      dailyRate: 6000,
      extraCharge: 24000,
      status: "ALERT_SENT" as const,
    },
    {
      containerNo: "MSCU-1187733",
      customerName: "Nile Star Trading",
      port: "Jebel Ali, Dubai",
      shippingLine: "MSC",
      gateInDate: new Date("2026-11-18"),
      freeDays: 5,
      freeTimeExpiresAt: new Date("2026-11-23"),
      daysUsed: 7,
      dailyRate: 4800,
      extraCharge: 9600,
      status: "INVOICED" as const,
    },
    {
      containerNo: "APLU-5520471",
      customerName: "BlueWave Logistics Co.",
      port: "Jebel Ali, Dubai",
      shippingLine: "APL",
      gateInDate: new Date("2026-11-10"),
      freeDays: 5,
      freeTimeExpiresAt: new Date("2026-11-15"),
      daysUsed: 6,
      dailyRate: 5200,
      extraCharge: 5200,
      status: "DISPUTED" as const,
    },
    {
      containerNo: "ONEY-7753310",
      customerName: "Falcon Freight Partners",
      port: "Colombo Port",
      shippingLine: "ONE",
      gateInDate: new Date("2026-11-08"),
      freeDays: 4,
      freeTimeExpiresAt: new Date("2026-11-12"),
      daysUsed: 4,
      dailyRate: 3600,
      extraCharge: 0,
      status: "CHARGE_LOGGED" as const,
    },
  ];

  for (const d of data) {
    await prisma.detentionCase.create({ data: { organizationId, ...d } });
  }

  console.log(`✔ Seeded ${data.length} detention cases`);
}
