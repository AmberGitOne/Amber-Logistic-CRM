import { prisma } from "./client";

type MilestoneSeed = {
  milestone:
    | "BOOKED"
    | "PICKED_UP"
    | "CUSTOMS_CLEARED"
    | "VESSEL_DEPARTED"
    | "IN_TRANSIT"
    | "ARRIVED_PORT"
    | "DELIVERED";
  label: string;
  timestamp?: Date;
  completed: boolean;
  exception?: string;
};

function standardMilestones(overrides: Record<number, Partial<MilestoneSeed>> = {}): MilestoneSeed[] {
  const base: MilestoneSeed[] = [
    { milestone: "BOOKED", label: "Shipment booked", completed: true },
    { milestone: "PICKED_UP", label: "Container picked up from warehouse", completed: true },
    { milestone: "CUSTOMS_CLEARED", label: "Customs clearance completed", completed: true },
    { milestone: "VESSEL_DEPARTED", label: "Vessel departed origin port", completed: true },
    { milestone: "IN_TRANSIT", label: "In transit", completed: true },
    { milestone: "ARRIVED_PORT", label: "Arrived at destination port", completed: false },
    { milestone: "DELIVERED", label: "Goods delivered to consignee", completed: false },
  ];
  return base.map((m, i) => ({ ...m, ...overrides[i] }));
}

/**
 * Mirrors frontend/src/lib/mock/shipments.ts
 *
 * `reference` is globally unique across all organizations, so a `tag` must
 * be passed when seeding any organization other than the original demo one
 * — otherwise this collides with org_demo_samudra's own references.
 */
export async function seedShipments(organizationId: string, tag?: string) {
  await prisma.milestoneEvent.deleteMany({
    where: { shipment: { organizationId } },
  });
  await prisma.shipment.deleteMany({ where: { organizationId } });

  const data = [
    {
      reference: "MUM-DXB-88291",
      customerName: "Al Habtoor Trading LLC",
      origin: "Mumbai (Nhava Sheva)",
      destination: "Jebel Ali, Dubai",
      containers: 10,
      containerType: "FT40" as const,
      currentMilestone: "IN_TRANSIT" as const,
      eta: new Date("2026-12-05T18:00:00Z"),
      hasException: false,
      value: 975000,
      milestones: standardMilestones({
        0: { timestamp: new Date("2026-11-27T09:10:00Z") },
        1: { timestamp: new Date("2026-11-27T15:40:00Z") },
        2: { timestamp: new Date("2026-11-28T11:20:00Z") },
        3: { timestamp: new Date("2026-11-29T02:00:00Z") },
        4: { timestamp: new Date("2026-12-01T00:00:00Z") },
      }),
    },
    {
      reference: "CHE-SIN-88277",
      customerName: "Oceanic Imports Pvt Ltd",
      origin: "Chennai",
      destination: "Singapore",
      containers: 4,
      containerType: "FT20" as const,
      currentMilestone: "CUSTOMS_CLEARED" as const,
      eta: new Date("2026-12-08T12:00:00Z"),
      hasException: true,
      exceptionNote: "Customs hold for additional document verification at origin.",
      value: 232000,
      milestones: standardMilestones({
        0: { timestamp: new Date("2026-11-29T07:00:00Z") },
        1: { timestamp: new Date("2026-11-29T18:00:00Z") },
        2: {
          timestamp: new Date("2026-12-01T09:00:00Z"),
          exception: "Delayed 1 day: extra document check",
        },
        3: { completed: false },
        4: { completed: false },
      }),
    },
    {
      reference: "MUN-RTM-88301",
      customerName: "Zenith Pharma Exports",
      origin: "Mundra",
      destination: "Rotterdam",
      containers: 6,
      containerType: "FT40_HC" as const,
      currentMilestone: "BOOKED" as const,
      eta: new Date("2026-12-22T00:00:00Z"),
      hasException: false,
      value: 1267000,
      milestones: standardMilestones({
        0: { timestamp: new Date("2026-12-02T04:00:00Z") },
        1: { completed: false },
        2: { completed: false },
        3: { completed: false },
        4: { completed: false },
      }),
    },
    {
      reference: "NSA-DXB-88190",
      customerName: "Nile Star Trading",
      origin: "Nhava Sheva",
      destination: "Jebel Ali, Dubai",
      containers: 8,
      containerType: "FT40" as const,
      currentMilestone: "DELIVERED" as const,
      eta: new Date("2026-11-30T00:00:00Z"),
      hasException: false,
      value: 764800,
      milestones: standardMilestones({
        0: { timestamp: new Date("2026-11-20T08:00:00Z") },
        1: { timestamp: new Date("2026-11-20T16:00:00Z") },
        2: { timestamp: new Date("2026-11-21T10:00:00Z") },
        3: { timestamp: new Date("2026-11-22T03:00:00Z") },
        4: { timestamp: new Date("2026-11-27T00:00:00Z") },
        5: { completed: true, timestamp: new Date("2026-11-29T11:00:00Z") },
        6: { completed: true, timestamp: new Date("2026-11-30T09:00:00Z") },
      }),
    },
    {
      reference: "KOL-CMB-88150",
      customerName: "Falcon Freight Partners",
      origin: "Kolkata",
      destination: "Colombo",
      containers: 3,
      containerType: "FT20" as const,
      currentMilestone: "ARRIVED_PORT" as const,
      eta: new Date("2026-12-03T00:00:00Z"),
      hasException: false,
      value: 89700,
      milestones: standardMilestones({
        0: { timestamp: new Date("2026-11-25T08:00:00Z") },
        1: { timestamp: new Date("2026-11-25T14:00:00Z") },
        2: { timestamp: new Date("2026-11-26T09:00:00Z") },
        3: { timestamp: new Date("2026-11-27T05:00:00Z") },
        4: { timestamp: new Date("2026-11-29T00:00:00Z") },
        5: { completed: true, timestamp: new Date("2026-12-02T06:00:00Z") },
      }),
    },
  ];

  for (const s of data) {
    const { milestones, ...shipment } = s;
    const reference = tag ? `${shipment.reference}-${tag}` : shipment.reference;
    await prisma.shipment.create({
      data: {
        organizationId,
        ...shipment,
        reference,
        milestones: {
          create: milestones.map((m, i) => ({ ...m, sortOrder: i })),
        },
      },
    });
  }

  console.log(`✔ Seeded ${data.length} shipments`);
}
