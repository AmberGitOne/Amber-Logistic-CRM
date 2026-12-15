/**
 * Seeds the full demo dataset (customers, quotations, shipments, POD,
 * detention cases, carrier audits, rate cards, activity feed) into an
 * EXISTING organization — the same data org_demo_samudra has, so any newly
 * onboarded client account shows a populated dashboard instead of empty
 * screens everywhere.
 *
 * Run with: npm run seed-org -- <organizationId> <shortTag>
 *   <organizationId>  — from `npm run list-clients`
 *   <shortTag>         — short unique suffix (e.g. "abhinav") appended to
 *                        every enquiryRef/shipment reference so they don't
 *                        collide with org_demo_samudra's or another
 *                        tenant's rows (those two fields are globally
 *                        unique across the whole database).
 *
 * Does NOT touch Organization or User rows — only the demo business data.
 */
import "dotenv/config";
import { prisma } from "../prisma/seed-data/client";
import { seedCustomers } from "../prisma/seed-data/customers";
import { seedQuotations } from "../prisma/seed-data/quotations";
import { seedShipments } from "../prisma/seed-data/shipments";
import { seedPod } from "../prisma/seed-data/pod";
import { seedDetention } from "../prisma/seed-data/detention";
import { seedAudits } from "../prisma/seed-data/audits";
import { seedRateCards } from "../prisma/seed-data/rate-cards";
import { seedActivity } from "../prisma/seed-data/activity";

async function main() {
  const [organizationId, tag] = process.argv.slice(2);

  if (!organizationId || !tag) {
    console.error(
      "\nUsage: npm run seed-org -- <organizationId> <shortTag>\n" +
        "  Run `npm run list-clients` first to find the organizationId.\n" +
        '  Example: npm run seed-org -- cmxiwbf5500003k1gzkqsz569 abhinav\n'
    );
    process.exitCode = 1;
    return;
  }

  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!org) {
    console.error(`\n✖ No organization found with id "${organizationId}".`);
    console.error("  Run `npm run list-clients` to see valid ids.\n");
    process.exitCode = 1;
    return;
  }

  console.log(`\nSeeding demo data into "${org.name}" (${org.id})...\n`);

  await seedCustomers(org.id);
  await seedQuotations(org.id, tag);
  await seedShipments(org.id, tag);
  await seedPod(org.id);
  await seedDetention(org.id);
  await seedAudits(org.id);
  await seedRateCards(org.id);
  await seedActivity(org.id);

  console.log(`\n✅ Done — "${org.name}" now has the full demo dataset.\n`);
}

main()
  .catch((err) => {
    console.error("\n✖ Seeding failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
