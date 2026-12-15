import { PrismaClient } from "@prisma/client";

/**
 * Single shared PrismaClient for every prisma/seed-data/*.ts module.
 *
 * Each seed-data file used to create its OWN `new PrismaClient()`. Since
 * scripts like seed.ts and seed-demo-data-for-org.ts import several of
 * these files together, that meant several independent connection pools
 * opening at once in a single script run — easily exceeding Supabase's
 * 15-connection session-pooler cap (EMAXCONNSESSION) even though no app
 * server was involved. Importing this one shared instance everywhere fixes
 * that: one script run = one pool, same as the main Express app already
 * does via src/config/prisma.ts.
 */
export const prisma = new PrismaClient();
