import { apiFetch } from "@/lib/api/client";
import { toEmailThread } from "@/lib/gmail-types";
import type { EmailThread, GmailStatus, BackendThread } from "@/lib/gmail-types";

// Re-exported for existing call sites (pages/components) that import
// types from "@/lib/api/gmail" — the actual definitions now live in the
// client-safe "@/lib/gmail-types" module so client components can import
// just the types/mapper without pulling in this file's server-only
// apiFetch (which depends on next/headers).
export type {
  EmailTag,
  EmailStatus,
  EmailThread,
  GmailStatus,
  AttachmentMeta,
  BackendThread,
  GmailLabel,
} from "@/lib/gmail-types";
export { toEmailThread } from "@/lib/gmail-types";

/** Server-only initial fetch for the /inbox page (same pattern as every other module's api/*.ts). */
export async function getGmailInbox(): Promise<{
  status: GmailStatus;
  threads: EmailThread[];
  isError: boolean;
  errorMessage?: string;
}> {
  const statusResult = await apiFetch<GmailStatus>("/api/gmail/status");
  const status = statusResult.data ?? { configured: false, connected: false };

  // Don't attempt to load threads if not connected yet — avoids a guaranteed
  // 404 round-trip on every page load before the user has connected Gmail.
  if (!status.connected) {
    return { status, threads: [], isError: false };
  }

  const threadsResult = await apiFetch<{ threads: BackendThread[] }>("/api/gmail/threads");
  return {
    status,
    threads: (threadsResult.data?.threads ?? []).map(toEmailThread),
    isError: threadsResult.isError,
    errorMessage: threadsResult.errorMessage,
  };
}
