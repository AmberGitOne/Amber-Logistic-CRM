import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Mirrors frontend/src/lib/mock/activity.ts (activityFeed array) */
export async function seedActivity(organizationId: string) {
  await prisma.activityItem.deleteMany({ where: { organizationId } });

  const data = [
    {
      type: "QUOTATION" as const,
      message: "AI drafted a quote for Zenith Pharma Exports (Mundra -> Rotterdam, 6x 40ft HC)",
      timestamp: new Date("2026-12-02T05:58:00Z"),
      actor: "AI Quotation Engine",
    },
    {
      type: "CHURN" as const,
      message: "ABC Exports Pvt Ltd flagged CRITICAL: weekly volume down 75% vs baseline",
      timestamp: new Date("2026-12-02T05:30:00Z"),
      actor: "Churn Monitor",
    },
    {
      type: "DETENTION" as const,
      message: "Free-time alert sent for container HLXU-4412098 (Zenith Pharma Exports)",
      timestamp: new Date("2026-12-02T04:10:00Z"),
      actor: "Detention Tracker",
    },
    {
      type: "POD" as const,
      message: "POD verified and invoice auto-created for Vishal Agro Foods (₹61,200)",
      timestamp: new Date("2026-12-01T18:22:00Z"),
      actor: "OCR Engine",
    },
    {
      type: "AUDIT" as const,
      message: "Carrier invoice from CMA CGM flagged: ₹16,500 mismatch vs quote (port fee + FX)",
      timestamp: new Date("2026-12-01T14:05:00Z"),
      actor: "Invoice Audit AI",
    },
    {
      type: "TRACKING" as const,
      message: "WhatsApp exception alert sent to Oceanic Imports: customs hold at Chennai",
      timestamp: new Date("2026-12-01T09:05:00Z"),
      actor: "Tracking Bot",
    },
    {
      type: "QUOTATION" as const,
      message: "Lost ENQ-10231 (BlueWave Logistics) — competitor replied in 12 min, we took 45",
      timestamp: new Date("2026-12-01T11:00:00Z"),
      actor: "Sales Desk",
    },
    {
      type: "POD" as const,
      message: "Garuda Retail POD flagged: stamp not readable, driver asked to retake photo",
      timestamp: new Date("2026-12-01T16:21:00Z"),
      actor: "OCR Engine",
    },
  ];

  for (const a of data) {
    await prisma.activityItem.create({ data: { organizationId, ...a } });
  }

  console.log(`✔ Seeded ${data.length} activity items`);
}
