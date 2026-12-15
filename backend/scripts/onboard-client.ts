/**
 * Admin-only CLI for onboarding a new paying client organization.
 *
 * Run with: npm run onboard
 *
 * This is intentionally NOT exposed anywhere in the product UI — per the
 * auth model, there is no public sign-up. We run this ourselves when a
 * client starts their monthly subscription, then hand them the printed
 * username(s) and password(s).
 *
 * What it does:
 *   1. Creates one Organization (the client company).
 *   2. Creates one or more User rows under it, each with a securely
 *      generated random password (bcrypt-hashed before storage).
 *   3. Prints a clear credentials summary at the end and optionally saves
 *      it to a local, git-ignored file for your own record-keeping.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient, UserRole } from "@prisma/client";
import { generateSecurePassword } from "./lib/password";
import { ask, askRequired, confirm, closePrompt } from "./lib/prompt";

const prisma = new PrismaClient();

const ROLES: UserRole[] = ["ADMIN", "OPERATIONS", "SALES", "ACCOUNTS", "DEVELOPER_ADMIN"];

interface ProvisionedUser {
  fullName: string;
  username: string;
  password: string;
  role: UserRole;
}

function slugifyUsername(fullName: string): string {
  return fullName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .join(".");
}

async function uniqueUsername(base: string): Promise<string> {
  let candidate = base;
  let suffix = 1;
  while (await prisma.user.findUnique({ where: { username: candidate } })) {
    suffix += 1;
    candidate = `${base}${suffix}`;
  }
  return candidate;
}

async function pickRole(defaultRole: UserRole): Promise<UserRole> {
  console.log("  Roles: " + ROLES.join(", "));
  const input = (await ask("  Role", defaultRole)).toUpperCase().trim();
  return ROLES.includes(input as UserRole) ? (input as UserRole) : defaultRole;
}

async function collectUser(isFirst: boolean): Promise<ProvisionedUser> {
  const fullName = await askRequired(isFirst ? "  Primary contact full name" : "  Full name");
  const suggestedUsername = slugifyUsername(fullName);
  const usernameInput = await ask("  Username", suggestedUsername);
  const username = await uniqueUsername(slugifyUsername(usernameInput) || suggestedUsername);

  const role = await pickRole(isFirst ? "ADMIN" : "SALES");

  const useGenerated = await confirm("  Auto-generate a secure password?", false);
  let password: string;
  if (useGenerated) {
    password = generateSecurePassword();
  } else {
    password = await askRequired("  Enter password for this user");
  }

  return { fullName, username, password, role };
}

async function main() {
  console.log("\n=== FreightPilot — New Client Onboarding ===\n");

  const orgName = await askRequired(
    "Client company name (e.g. Samudra Freight & Logistics Pvt Ltd)"
  );

  const existingOrg = await prisma.organization.findFirst({ where: { name: orgName } });
  if (existingOrg) {
    const proceed = await confirm(
      `⚠ An organization named "${orgName}" already exists (id: ${existingOrg.id}). Add users to it instead?`,
      true
    );
    if (!proceed) {
      console.log("Aborted. No changes made.");
      closePrompt();
      return;
    }
  }

  const org =
    existingOrg ??
    (await prisma.organization.create({
      data: { name: orgName },
    }));

  console.log(`\n✔ Organization ready: "${org.name}" (id: ${org.id})\n`);

  const users: ProvisionedUser[] = [];
  let addMore = true;
  let first = !existingOrg;

  while (addMore) {
    console.log(`\n--- User ${users.length + 1} ---`);
    const user = await collectUser(first);
    users.push(user);
    first = false;
    addMore = await confirm("\nAdd another user for this organization?", true);
  }

  console.log("\nCreating users...");
  for (const u of users) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    await prisma.user.create({
      data: {
        organizationId: org.id,
        username: u.username,
        passwordHash,
        fullName: u.fullName,
        role: u.role,
      },
    });
    console.log(`  ✔ ${u.fullName} (${u.username}) — ${u.role}`);
  }

  printSummary(org.name, org.id, users);

  const saveToFile = await confirm(
    "\nSave these credentials to a local file (scripts/.credentials/)?",
    false
  );
  if (saveToFile) {
    saveCredentialsFile(org.name, org.id, users);
  }

  closePrompt();
}

function printSummary(orgName: string, orgId: string, users: ProvisionedUser[]) {
  console.log("\n================================================");
  console.log(" ONBOARDING COMPLETE");
  console.log("================================================");
  console.log(`Organization: ${orgName}`);
  console.log(`Org ID:       ${orgId}`);
  console.log("------------------------------------------------");
  console.log("Hand these credentials to the client (securely):");
  console.log("------------------------------------------------");
  for (const u of users) {
    console.log(`  Name:     ${u.fullName}`);
    console.log(`  Role:     ${u.role}`);
    console.log(`  Username: ${u.username}`);
    console.log(`  Password: ${u.password}`);
    console.log("  --");
  }
  console.log("================================================\n");
}

function saveCredentialsFile(orgName: string, orgId: string, users: ProvisionedUser[]) {
  const dir = path.join(__dirname, ".credentials");
  fs.mkdirSync(dir, { recursive: true });
  const safeName = orgName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const file = path.join(dir, `${safeName}-${Date.now()}.txt`);

  const lines = [
    `Organization: ${orgName}`,
    `Org ID: ${orgId}`,
    `Generated: ${new Date().toISOString()}`,
    "",
    ...users.flatMap((u) => [
      `Name: ${u.fullName}`,
      `Role: ${u.role}`,
      `Username: ${u.username}`,
      `Password: ${u.password}`,
      "",
    ]),
  ];

  fs.writeFileSync(file, lines.join("\n"), "utf-8");
  console.log(`✔ Saved to ${file}`);
  console.log("  (this folder is git-ignored — delete the file once credentials are delivered)");
}

main()
  .catch((err) => {
    console.error("\n✖ Onboarding failed:", err);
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
