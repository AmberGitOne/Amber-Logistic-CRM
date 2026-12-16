import { prisma } from "@/config/prisma";
import { env } from "@/config/env";
import * as gmailService from "@/modules/gmail/gmail.service";
import { queueAnalysis } from "@/modules/ai-quotation/ai-quotation.service";
import { recoverUnreadWhatsapp } from "@/modules/whatsapp/whatsapp.inbound.service";

/** Short delay so restarts settle before the first check. */
const FIRST_CHECK_DELAY_MS = 15_000;
/** Only recent mail is recovered, so old unanalyzed threads don't eat AI quota. */
const RECOVERY_WINDOW_MS = 24 * 60 * 60 * 1000;
const FAILED_RETRY_AFTER_MS = 60 * 60 * 1000;

const syncsInFlight = new Map<string, Promise<number>>();

/**
 * Syncs one org's mailbox and queues AI analysis of new mail. Used by both
 * the inbox page and the background poller; a call made while that org is
 * already syncing joins the running sync, so no email is analyzed twice.
 */
export function syncAndAnalyze(organizationId: string): Promise<number> {
  const running = syncsInFlight.get(organizationId);
  if (running) return running;

  const sync = gmailService
    .syncInbox(organizationId)
    .then(({ syncedCount, upsertedEmailThreadIds }) => {
      queueAnalysis(organizationId, upsertedEmailThreadIds);
      return syncedCount;
    })
    .finally(() => syncsInFlight.delete(organizationId));
  syncsInFlight.set(organizationId, sync);
  return sync;
}

/**
 * Re-queues recent mail whose analysis never finished: the queue lives in
 * memory, so a restart drops it, and Gmail/Gemini outages leave threads
 * FAILED. Threads that already have a quotation are left alone.
 */
async function recoverUnfinished(organizationId: string) {
  if (!env.isGeminiConfigured) return;

  const threads = await prisma.emailThread.findMany({
    where: {
      organizationId,
      lastMessageAt: { gte: new Date(Date.now() - RECOVERY_WINDOW_MS) },
      // The same labels analyzeThread skips.
      NOT: { labelIds: { hasSome: ["SENT", "DRAFT", "TRASH", "SPAM"] } },
      OR: [
        { aiQuotationRequest: { is: null } },
        { aiQuotationRequest: { is: { status: "PENDING", quotationId: null } } },
        {
          aiQuotationRequest: {
            is: {
              status: "FAILED",
              quotationId: null,
              updatedAt: { lt: new Date(Date.now() - FAILED_RETRY_AFTER_MS) },
            },
          },
        },
      ],
    },
    select: { id: true },
  });
  queueAnalysis(organizationId, threads.map((t) => t.id));
}

async function checkAllMailboxes() {
  // WhatsApp messages arrive by webhook; this only retries ones never read.
  try {
    await recoverUnreadWhatsapp();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[whatsapp] recovery failed:", err instanceof Error ? err.message : err);
  }

  if (!env.isGmailConfigured) return;
  const accounts = await prisma.gmailAccount.findMany({ select: { organizationId: true } });
  for (const { organizationId } of accounts) {
    // One org's expired Gmail access must not stop the others.
    try {
      await syncAndAnalyze(organizationId);
      await recoverUnfinished(organizationId);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(
        `[gmail-poller] org ${organizationId}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
}

/**
 * Checks every connected mailbox on a timer, so new enquiries are captured
 * with no one logged in, and retries unread WhatsApp messages.
 */
export function startGmailPoller() {
  if (!(env.gmailPollMinutes > 0)) return;

  // Re-armed only after a check finishes, so slow checks never overlap.
  const schedule = (delayMs: number) =>
    setTimeout(async () => {
      try {
        await checkAllMailboxes();
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("[gmail-poller] check failed:", err instanceof Error ? err.message : err);
      }
      schedule(env.gmailPollMinutes * 60_000);
    }, delayMs);

  schedule(FIRST_CHECK_DELAY_MS);
  // eslint-disable-next-line no-console
  console.log(`📬 Checking for new enquiries every ${env.gmailPollMinutes} min`);
}
