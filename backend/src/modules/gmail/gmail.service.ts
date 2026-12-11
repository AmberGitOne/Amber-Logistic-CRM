import { google } from "googleapis";
import type { gmail_v1 } from "googleapis";
import { prisma } from "@/config/prisma";
import { env } from "@/config/env";
import { HttpError } from "@/middleware/error-handler";

const SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/userinfo.email",
];

function assertConfigured() {
  if (!env.isGmailConfigured) {
    throw new HttpError(
      503,
      "Gmail is not configured on this server. Ask an admin to set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET."
    );
  }
}

function newOAuthClient() {
  assertConfigured();
  return new google.auth.OAuth2(
    env.googleClientId,
    env.googleClientSecret,
    env.googleRedirectUri
  );
}

/** Builds the Google consent-screen URL the user is redirected to. `state` carries the organizationId (and is verified on callback). */
export function buildAuthUrl(state: string): string {
  const client = newOAuthClient();
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent", // forces a refresh_token to be returned every time
    scope: SCOPES,
    state,
  });
}

/** Exchanges the OAuth "code" from Google's redirect for tokens, fetches the connected address, and upserts the GmailAccount row. */
export async function connectGmailAccount(params: {
  organizationId: string;
  code: string;
  connectedBy: string;
}) {
  const client = newOAuthClient();
  const { tokens } = await client.getToken(params.code);
  if (!tokens.access_token || !tokens.refresh_token || !tokens.expiry_date) {
    throw new HttpError(
      400,
      "Google did not return a refresh token. Remove this app's access at https://myaccount.google.com/permissions and try connecting again."
    );
  }
  client.setCredentials(tokens);

  const oauth2 = google.oauth2({ version: "v2", auth: client });
  const { data: profile } = await oauth2.userinfo.get();
  if (!profile.email) {
    throw new HttpError(502, "Could not read the connected Google account's email address.");
  }

  await prisma.gmailAccount.upsert({
    where: { organizationId: params.organizationId },
    update: {
      emailAddress: profile.email,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      tokenExpiry: new Date(tokens.expiry_date),
      connectedBy: params.connectedBy,
    },
    create: {
      organizationId: params.organizationId,
      emailAddress: profile.email,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      tokenExpiry: new Date(tokens.expiry_date),
      connectedBy: params.connectedBy,
    },
  });

  return profile.email;
}

/**
 * Returns an authenticated Gmail API client for the org's connected
 * mailbox, refreshing the access token first if it has expired. Throws a
 * clear 404-style error if no mailbox is connected yet.
 */
async function getGmailClientForOrg(organizationId: string): Promise<gmail_v1.Gmail> {
  const account = await prisma.gmailAccount.findUnique({ where: { organizationId } });
  if (!account) {
    throw new HttpError(404, "No Gmail account connected for this workspace yet.");
  }

  const client = newOAuthClient();
  client.setCredentials({
    access_token: account.accessToken,
    refresh_token: account.refreshToken,
    expiry_date: account.tokenExpiry.getTime(),
  });

  // Refresh proactively if expiring within 2 minutes.
  if (account.tokenExpiry.getTime() - Date.now() < 2 * 60 * 1000) {
    const { credentials } = await client.refreshAccessToken();
    client.setCredentials(credentials);
    if (credentials.access_token && credentials.expiry_date) {
      await prisma.gmailAccount.update({
        where: { organizationId },
        data: {
          accessToken: credentials.access_token,
          tokenExpiry: new Date(credentials.expiry_date),
        },
      });
    }
  }

  return google.gmail({ version: "v1", auth: client });
}

export async function getConnectionStatus(organizationId: string) {
  const account = await prisma.gmailAccount.findUnique({ where: { organizationId } });
  if (!account) return { connected: false as const };
  return {
    connected: true as const,
    emailAddress: account.emailAddress,
    connectedAt: account.connectedAt,
  };
}

export async function disconnectGmailAccount(organizationId: string) {
  await prisma.gmailAccount.deleteMany({ where: { organizationId } });
}

function decodeHeader(headers: gmail_v1.Schema$MessagePartHeader[] | undefined, name: string) {
  return headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

function parseFrom(fromHeader: string): { name: string | null; email: string } {
  const match = fromHeader.match(/^(.*?)\s*<(.+)>$/);
  if (match) {
    const name = match[1].replace(/"/g, "").trim();
    return { name: name || null, email: match[2].trim() };
  }
  return { name: null, email: fromHeader.trim() };
}

/**
 * Gmail system labels synced into folders, mirroring real Gmail's left
 * nav. "All Mail" isn't queried separately — it's just the union of
 * everything else, computed client-side from labelIds.
 */
const SYNCED_LABELS = ["INBOX", "SENT", "DRAFT", "STARRED", "IMPORTANT", "SPAM", "TRASH"] as const;

export interface GmailLabelMeta {
  id: string;
  name: string;
  type: "system" | "user";
  color: { backgroundColor: string; textColor: string } | null;
  messagesTotal?: number;
  messagesUnread?: number;
  threadsTotal?: number;
  threadsUnread?: number;
}

/** GET-all: every label in the mailbox — Gmail's built-ins (INBOX, SENT, ...) plus any user-created custom labels. */
export async function listLabels(organizationId: string): Promise<GmailLabelMeta[]> {
  const gmail = await getGmailClientForOrg(organizationId);
  const { data } = await gmail.users.labels.list({ userId: "me" });
  return (data.labels ?? [])
    .filter((l) => l.id && l.name)
    .map((l) => ({
      id: l.id!,
      name: l.name!,
      type: (l.type as "system" | "user") ?? "user",
      color: l.color?.backgroundColor && l.color?.textColor
        ? { backgroundColor: l.color.backgroundColor, textColor: l.color.textColor }
        : null,
      messagesTotal: l.messagesTotal ?? undefined,
      messagesUnread: l.messagesUnread ?? undefined,
      threadsTotal: l.threadsTotal ?? undefined,
      threadsUnread: l.threadsUnread ?? undefined,
    }));
}

/** Creates a brand-new custom (user) label, exactly like Gmail's "Create new label". */
export async function createLabel(
  organizationId: string,
  params: { name: string; backgroundColor?: string; textColor?: string }
) {
  const gmail = await getGmailClientForOrg(organizationId);
  const { data } = await gmail.users.labels.create({
    userId: "me",
    requestBody: {
      name: params.name,
      labelListVisibility: "labelShow",
      messageListVisibility: "show",
      color:
        params.backgroundColor && params.textColor
          ? { backgroundColor: params.backgroundColor, textColor: params.textColor }
          : undefined,
    },
  });
  return data;
}

/** Renames and/or recolors an existing label (Gmail's "Edit" on a label). */
export async function updateLabel(
  organizationId: string,
  labelId: string,
  params: { name?: string; backgroundColor?: string; textColor?: string }
) {
  const gmail = await getGmailClientForOrg(organizationId);
  const { data } = await gmail.users.labels.patch({
    userId: "me",
    id: labelId,
    requestBody: {
      ...(params.name ? { name: params.name } : {}),
      ...(params.backgroundColor && params.textColor
        ? { color: { backgroundColor: params.backgroundColor, textColor: params.textColor } }
        : {}),
    },
  });
  return data;
}

/**
 * Deletes a label from Gmail, then scrubs its id out of every cached
 * EmailThread.labelIds array for this org so the sidebar/folder view
 * doesn't keep showing a dangling reference until the next full sync.
 */
export async function deleteLabel(organizationId: string, labelId: string) {
  const gmail = await getGmailClientForOrg(organizationId);
  await gmail.users.labels.delete({ userId: "me", id: labelId });
  await prisma.$executeRaw`
    UPDATE email_threads
    SET "labelIds" = array_remove("labelIds", ${labelId})
    WHERE "organizationId" = ${organizationId}
  `;
}

/** Adds and/or removes labels on a thread's messages — Gmail's drag-to-label / label picker action. */
export async function modifyThreadLabels(
  organizationId: string,
  gmailThreadId: string,
  params: { addLabelIds?: string[]; removeLabelIds?: string[] }
) {
  const gmail = await getGmailClientForOrg(organizationId);
  const { data } = await gmail.users.threads.modify({
    userId: "me",
    id: gmailThreadId,
    requestBody: {
      addLabelIds: params.addLabelIds,
      removeLabelIds: params.removeLabelIds,
    },
  });
  return data;
}

/** Moves a thread to Trash — Gmail's own soft-delete (`users.threads.trash`), reversible via "Move to Inbox"/untrash. */
export async function trashThread(organizationId: string, gmailThreadId: string) {
  const gmail = await getGmailClientForOrg(organizationId);
  const { data } = await gmail.users.threads.trash({ userId: "me", id: gmailThreadId });
  return data;
}

/**
 * Restores a thread out of Trash — Gmail's "Move to Inbox" action from
 * within Trash. The raw `untrash` API call only removes the TRASH label
 * (matching Gmail's internal semantics of "no longer deleted", which can
 * leave a thread in archived limbo with no INBOX label); real Gmail's
 * "Move to Inbox" button additionally re-adds INBOX, which is what users
 * actually expect "restore" to mean, so we do both here.
 */
export async function untrashThread(organizationId: string, gmailThreadId: string) {
  const gmail = await getGmailClientForOrg(organizationId);
  await gmail.users.threads.untrash({ userId: "me", id: gmailThreadId });
  const { data } = await gmail.users.threads.modify({
    userId: "me",
    id: gmailThreadId,
    requestBody: { addLabelIds: ["INBOX"] },
  });
  return data;
}

/** Immediately and permanently deletes a thread — Gmail's "Delete forever" action, only available from within Trash. Cannot be undone. */
export async function deleteThreadPermanently(organizationId: string, gmailThreadId: string) {
  const gmail = await getGmailClientForOrg(organizationId);
  await gmail.users.threads.delete({ userId: "me", id: gmailThreadId });
}

/**
 * Pulls the latest threads from every relevant Gmail folder (Inbox, Sent,
 * Drafts, Starred, Important, Spam, Trash) in parallel and upserts
 * lightweight CRM metadata rows (EmailThread) for any threads we haven't
 * seen before — storing each thread's full labelIds so the frontend's
 * Gmail-style folder sidebar can filter client-side without a separate
 * round-trip per folder. Existing threads keep their tag/status/remark
 * untouched — only lastMessageAt/snippet/labelIds are refreshed.
 *
 * Syncing SENT/DRAFT too (not just INBOX) matters because a brand-new
 * "Compose" to someone who has never emailed us creates a thread that
 * only ever carries the SENT label — without this it would never show up.
 */
export async function syncInbox(organizationId: string, maxResults = 30) {
  const account = await prisma.gmailAccount.findUnique({ where: { organizationId } });
  if (!account) throw new HttpError(404, "No Gmail account connected for this workspace yet.");
  const gmail = await getGmailClientForOrg(organizationId);

  // Pull every user-created custom label too (not just the fixed system
  // ones) so threads filed under a custom label the user made in this CRM
  // (or in real Gmail directly) get synced and show up under that label
  // in the sidebar, exactly like Gmail itself.
  const { data: labelsData } = await gmail.users.labels.list({ userId: "me" });
  const customLabelIds = (labelsData.labels ?? [])
    .filter((l) => l.type === "user" && l.id)
    .map((l) => l.id!);
  const labelsToSync = [...SYNCED_LABELS, ...customLabelIds];

  const labelResults = await Promise.all(
    labelsToSync.map((label) =>
      gmail.users.threads.list({ userId: "me", maxResults, labelIds: [label] })
    )
  );

  const seen = new Set<string>();
  const threads = labelResults
    .flatMap((r) => r.data.threads ?? [])
    .filter((t) => {
      if (!t.id || seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });

  // Fetch each thread's details with bounded concurrency instead of one
  // at a time — sequential fetches were the main reason syncing felt
  // "stuck" (a mailbox with ~20-30 threads could take 10+ seconds one
  // request at a time; in parallel batches it's a couple of seconds).
  const CONCURRENCY = 8;
  const upsertedEmailThreadIds: string[] = [];
  for (let i = 0; i < threads.length; i += CONCURRENCY) {
    const batch = threads.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map((t) => syncOneThread(gmail, organizationId, account.emailAddress, t.id))
    );
    for (const id of results) if (id) upsertedEmailThreadIds.push(id);
  }

  return { syncedCount: threads.length, upsertedEmailThreadIds };
}

/** Fetches one thread's metadata from Gmail and upserts its EmailThread row. Returns the EmailThread's own (DB) id, or null if skipped. Skips threads Gmail has since merged/removed instead of failing the whole sync. */
async function syncOneThread(
  gmail: gmail_v1.Gmail,
  organizationId: string,
  accountEmail: string,
  threadId: string | null | undefined
): Promise<string | null> {
  if (!threadId) return null;

  let full: gmail_v1.Schema$Thread;
  try {
    const res = await gmail.users.threads.get({
      userId: "me",
      id: threadId,
      format: "metadata",
      metadataHeaders: ["Subject", "From", "Date"],
    });
    full = res.data;
  } catch {
    // Can happen for a thread that Gmail has since merged/removed (e.g.
    // sending a test email to your own connected address causes Gmail
    // to fold the sent + received copies into a different thread id).
    return null;
  }

  const messages = full.messages ?? [];
  const lastMessage = messages[messages.length - 1];
  if (!lastMessage) return null;

  const headers = lastMessage.payload?.headers;
  const subject = decodeHeader(headers, "Subject") || "(no subject)";
  let fromRaw = decodeHeader(headers, "From");
  // If the newest message in the thread was sent BY us (e.g. a fresh
  // Compose, or our own reply was the last word), show the counterparty
  // (the "To" header) in the list instead of our own address — that's
  // what a user expects to see ("who is this thread with"), not "me".
  if (fromRaw.toLowerCase().includes(accountEmail.toLowerCase())) {
    fromRaw = decodeHeader(headers, "To") || fromRaw;
  }
  const { name: fromName, email: fromEmail } = parseFrom(fromRaw);
  const dateHeader = decodeHeader(headers, "Date");
  const lastMessageAt = dateHeader ? new Date(dateHeader) : new Date();
  const snippet = full.snippet ?? "";
  const labelIds = lastMessage.labelIds ?? [];

  // Gmail's own UNREAD label on the newest message is the signal we use
  // to default new threads into the "Unanswered" tag; everything else
  // starts as "New" until a human looks at it.
  const isUnread = labelIds.includes("UNREAD");

  const existing = await prisma.emailThread.findUnique({ where: { gmailThreadId: threadId } });
  if (existing) {
    const updated = await prisma.emailThread.update({
      where: { gmailThreadId: threadId },
      data: { subject, fromName, fromEmail, snippet, lastMessageAt, labelIds, isUnread },
    });
    // Only worth re-running the (quota-limited) AI pipeline when a NEW
    // message actually landed in this thread since we last saw it — not on
    // every sync of an already-seen, unchanged thread. Without this check,
    // every thread in the mailbox got re-sent to Gemini on every 60s
    // auto-sync + tab-focus sync, burning through the free tier's
    // 20-requests/day quota within minutes even with a handful of emails.
    const hasNewMessage = lastMessageAt.getTime() !== existing.lastMessageAt.getTime();
    return hasNewMessage ? updated.id : null;
  } else {
    const created = await prisma.emailThread.create({
      data: {
        organizationId,
        gmailThreadId: threadId,
        subject,
        fromName,
        fromEmail,
        snippet,
        lastMessageAt,
        labelIds,
        isUnread,
        tag: isUnread ? "UNANSWERED" : "NEW",
        status: "OPEN",
      },
    });
    return created.id;
  }
}

export interface AttachmentMeta {
  attachmentId: string;
  filename: string;
  mimeType: string;
  size: number;
}

function extractAttachments(part: gmail_v1.Schema$MessagePart | undefined): AttachmentMeta[] {
  if (!part) return [];
  const found: AttachmentMeta[] = [];
  if (part.filename && part.body?.attachmentId) {
    found.push({
      attachmentId: part.body.attachmentId,
      filename: part.filename,
      mimeType: part.mimeType ?? "application/octet-stream",
      size: part.body.size ?? 0,
    });
  }
  for (const child of part.parts ?? []) {
    found.push(...extractAttachments(child));
  }
  return found;
}

/** Full message bodies (+ attachment metadata) for one thread, for the reading pane. */
export async function getThreadMessages(organizationId: string, gmailThreadId: string) {
  const gmail = await getGmailClientForOrg(organizationId);
  const { data } = await gmail.users.threads.get({
    userId: "me",
    id: gmailThreadId,
    format: "full",
  });

  return (data.messages ?? []).map((m) => {
    const headers = m.payload?.headers;
    const from = parseFrom(decodeHeader(headers, "From"));
    return {
      id: m.id!,
      subject: decodeHeader(headers, "Subject"),
      from,
      to: decodeHeader(headers, "To"),
      date: decodeHeader(headers, "Date"),
      snippet: m.snippet ?? "",
      bodyHtml: extractBody(m.payload, "text/html"),
      bodyText: extractBody(m.payload, "text/plain"),
      attachments: extractAttachments(m.payload),
    };
  });
}

/** Downloads one attachment's raw bytes, for the download-link endpoint. */
export async function getAttachment(
  organizationId: string,
  gmailMessageId: string,
  attachmentId: string
) {
  const gmail = await getGmailClientForOrg(organizationId);
  const { data } = await gmail.users.messages.attachments.get({
    userId: "me",
    messageId: gmailMessageId,
    id: attachmentId,
  });
  if (!data.data) throw new HttpError(404, "Attachment not found");
  return Buffer.from(data.data, "base64url");
}

function extractBody(
  part: gmail_v1.Schema$MessagePart | undefined,
  mimeType: "text/html" | "text/plain"
): string | null {
  if (!part) return null;
  if (part.mimeType === mimeType && part.body?.data) {
    return Buffer.from(part.body.data, "base64url").toString("utf-8");
  }
  for (const child of part.parts ?? []) {
    const found = extractBody(child, mimeType);
    if (found) return found;
  }
  return null;
}

export interface OutgoingAttachment {
  filename: string;
  mimeType: string;
  /** Raw file bytes, as provided by multer's in-memory storage. */
  buffer: Buffer;
}

/**
 * Builds a raw RFC 2822 email, as either a simple text/html message or a
 * multipart/mixed MIME message when attachments are present (required by
 * SMTP/Gmail for file attachments — a plain Content-Type: text/html
 * message cannot carry binary parts).
 */
function buildRawMessage(params: {
  to: string;
  subject: string;
  body: string;
  inReplyTo?: string;
  threadReferences?: string;
  attachments?: OutgoingAttachment[];
}) {
  const headerLines = [`To: ${params.to}`, `Subject: ${params.subject}`, "MIME-Version: 1.0"];
  if (params.inReplyTo) {
    headerLines.push(`In-Reply-To: ${params.inReplyTo}`);
    headerLines.push(`References: ${params.threadReferences ?? params.inReplyTo}`);
  }

  if (!params.attachments || params.attachments.length === 0) {
    headerLines.push("Content-Type: text/html; charset=utf-8");
    const message = [...headerLines, "", params.body].join("\r\n");
    return Buffer.from(message).toString("base64url");
  }

  const boundary = `fp_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  headerLines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);

  const parts = [
    `--${boundary}`,
    "Content-Type: text/html; charset=utf-8",
    "",
    params.body,
    "",
  ];

  for (const att of params.attachments) {
    parts.push(
      `--${boundary}`,
      `Content-Type: ${att.mimeType}; name="${att.filename}"`,
      "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename="${att.filename}"`,
      "",
      att.buffer.toString("base64"),
      ""
    );
  }
  parts.push(`--${boundary}--`);

  const message = [...headerLines, "", ...parts].join("\r\n");
  return Buffer.from(message).toString("base64url");
}

/** Sends a brand-new email (used by "Compose"), optionally with file attachments. */
export async function sendNewEmail(
  organizationId: string,
  params: { to: string; subject: string; body: string; attachments?: OutgoingAttachment[] }
) {
  const gmail = await getGmailClientForOrg(organizationId);
  const raw = buildRawMessage(params);
  const { data } = await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
  return data;
}

/** Replies within an existing Gmail thread (used by the inbox reply box), optionally with file attachments. */
export async function replyToThread(
  organizationId: string,
  params: {
    gmailThreadId: string;
    to: string;
    subject: string;
    body: string;
    attachments?: OutgoingAttachment[];
  }
) {
  const gmail = await getGmailClientForOrg(organizationId);

  // Need the Message-Id header of the last message to set In-Reply-To.
  const { data: thread } = await gmail.users.threads.get({
    userId: "me",
    id: params.gmailThreadId,
    format: "metadata",
    metadataHeaders: ["Message-Id", "References"],
  });
  const last = thread.messages?.[thread.messages.length - 1];
  const messageId = decodeHeader(last?.payload?.headers, "Message-Id");
  const references = decodeHeader(last?.payload?.headers, "References");

  const raw = buildRawMessage({
    to: params.to,
    subject: params.subject.startsWith("Re:") ? params.subject : `Re: ${params.subject}`,
    body: params.body,
    inReplyTo: messageId || undefined,
    threadReferences: references || messageId || undefined,
    attachments: params.attachments,
  });

  const { data } = await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw, threadId: params.gmailThreadId },
  });
  return data;
}
