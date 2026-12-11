/**
 * Seeds the database with one demo organization, two login users, and
 * realistic sample data for every module — mirroring the frontend's mock
 * data (frontend/src/lib/mock/*) so the UI looks identical once wired to
 * the real API.
 *
 * Run with: npm run seed
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // 1. Organization (the paying client company)
  const orgData = {
    name: "Samudra Freight & Logistics Pvt Ltd",
    gstin: "27AAFCS1234K1Z5",
    primaryPort: "Nhava Sheva (JNPT), Mumbai",
    defaultMarginPercent: 12,
    detentionAlertHours: 24,
    churnAlertThresholdPercent: 20,
  };
  const org = await prisma.organization.upsert({
    where: { id: "org_demo_samudra" },
    update: orgData,
    create: { id: "org_demo_samudra", ...orgData },
  });

  // 2. Users — seeded directly by us. No self sign-up, no forgot-password.
  // Remove any previously-seeded demo users that are no longer current.
  await prisma.user.deleteMany({
    where: { username: { in: ["priya.nair", "arjun.singh"] } },
  });

  const adminPasswordHash = await bcrypt.hash("Freight@123", 10);
  const devAdminPasswordHash = await bcrypt.hash("DevAdmin@123", 10);

  await prisma.user.upsert({
    where: { username: "raj.singh" },
    update: {},
    create: {
      organizationId: org.id,
      username: "raj.singh",
      passwordHash: adminPasswordHash,
      fullName: "Raj Singh",
      role: "ADMIN",
    },
  });

  await prisma.user.upsert({
    where: { username: "bhavesh.nanda" },
    update: {},
    create: {
      organizationId: org.id,
      username: "bhavesh.nanda",
      passwordHash: devAdminPasswordHash,
      fullName: "Bhavesh Nanda",
      role: "DEVELOPER_ADMIN",
    },
  });

  console.log("✔ Organization + users seeded");
  console.log("  Login with: raj.singh / Freight@123 (ADMIN)");
  console.log("  Login with: bhavesh.nanda / DevAdmin@123 (DEVELOPER_ADMIN)");

  return org.id;
}

main()
  .then(async (orgId) => {
    await seedCustomers(orgId);
    await seedQuotations(orgId);
    await seedShipments(orgId);
    await seedPod(orgId);
    await seedDetention(orgId);
    await seedAudits(orgId);
    await seedRateCards(orgId);
    await seedActivity(orgId);
    console.log("✅ Seed complete");
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

// --- helpers below import from split seed-data files to keep this file short ---
import { seedCustomers } from "./seed-data/customers";
import { seedQuotations } from "./seed-data/quotations";
import { seedShipments } from "./seed-data/shipments";
import { seedPod } from "./seed-data/pod";
import { seedDetention } from "./seed-data/detention";
import { seedAudits } from "./seed-data/audits";
import { seedRateCards } from "./seed-data/rate-cards";
import { seedActivity } from "./seed-data/activity";
