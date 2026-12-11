/**
 * Admin-only CLI to list all client organizations and their users.
 * Handy to check for duplicates or confirm an onboarding worked.
 *
 * Run with: npm run list-clients
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const orgs = await prisma.organization.findMany({
    include: { users: { orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "asc" },
  });

  if (orgs.length === 0) {
    console.log("No organizations found. Run `npm run onboard` to create one.");
    return;
  }

  console.log(`\nFound ${orgs.length} organization(s):\n`);
  for (const org of orgs) {
    console.log(`▸ ${org.name}  (id: ${org.id})`);
    if (org.users.length === 0) {
      console.log("    (no users yet)");
    }
    for (const u of org.users) {
      const status = u.isActive ? "active" : "DISABLED";
      console.log(`    - ${u.fullName} · @${u.username} · ${u.role} · ${status}`);
    }
    console.log("");
  }
}

main()
  .catch((err) => {
    console.error("Failed to list clients:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
