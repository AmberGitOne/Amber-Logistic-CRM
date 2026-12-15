/**
 * Admin-only CLI to reset a user's password (since there is intentionally
 * no self-service "forgot password" flow — only we can do this).
 *
 * Run with: npm run reset-password
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { generateSecurePassword } from "./lib/password";
import { askRequired, confirm, closePrompt } from "./lib/prompt";

const prisma = new PrismaClient();

async function main() {
  console.log("\n=== FreightPilot — Reset User Password ===\n");

  const username = await askRequired("Username to reset");
  const user = await prisma.user.findUnique({ where: { username } });

  if (!user) {
    console.log(`✖ No user found with username "${username}".`);
    closePrompt();
    process.exitCode = 1;
    return;
  }

  console.log(`Found: ${user.fullName} (${user.role}) at org ${user.organizationId}`);

  const useGenerated = await confirm("Auto-generate a new secure password?", false);
  const newPassword = useGenerated ? generateSecurePassword() : await askRequired("New password");

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });

  console.log("\n================================================");
  console.log(" PASSWORD RESET COMPLETE");
  console.log("================================================");
  console.log(`Username:     ${user.username}`);
  console.log(`New password: ${newPassword}`);
  console.log("================================================\n");

  closePrompt();
}

main()
  .catch((err) => {
    console.error("\n✖ Reset failed:", err);
    closePrompt();
    process.exitCode = 1;
  })
  .finally(async () => {
    // Always release this script's own DB connection, whether it succeeded,
    // failed, or exited early — otherwise a failed run leaks a connection
    // that lingers until Supabase's session pool fills up (EMAXCONNSESSION
    // on every subsequent run, even though nothing else is actually wrong).
    await prisma.$disconnect();
  });
