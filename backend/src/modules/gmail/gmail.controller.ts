import type { Request, Response } from "express";
import { prisma } from "@/config/prisma";
import { env } from "@/config/env";
import { HttpError } from "@/middleware/error-handler";
import * as gmailService from "@/modules/gmail/gmail.service";
import type { OutgoingAttachment } from "@/modules/gmail/gmail.service";
import { queueAnalysis } from "@/modules/ai-quotation/ai-quotation.service";
import {
  updateThreadSchema,
  sendEmailSchema,
  replyEmailSchema,
  createLabelSchema,
  updateLabelSchema,
  modifyThreadLabelsSchema,
} from "@/modules/gmail/gmail.schema";

/** Maps multer's in-memory uploaded files to the shape gmail.service expects. */
function toOutgoingAttachments(files: Express.Multer.File[] | undefined): OutgoingAttachment[] {
  return (files ?? []).map((f) => ({
    filename: f.originalname,
    mimeType: f.mimetype,
    buffer: f.buffer,
  }));
}

/** GET /api/gmail/status — whether a mailbox is connected for this org */
export async function getStatus(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const status = await gmailService.getConnectionStatus(organizationId);
  res.json({ ...status, configured: env.isGmailConfigured });
}

/**
 * GET /api/gmail/oauth/url — returns the Google consent-screen URL as JSON
 * (not a redirect) so the Next.js BFF route handler can fetch it with the
 * user's Bearer token and then redirect the browser itself. A direct
 * browser redirect to this (cross-origin) backend endpoint wouldn't carry
 * the frontend's httpOnly session cookie, since that cookie is scoped to
 * the Next.js origin, not this Express server's origin.
 */
export async function getOAuthUrl(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const url = gmailService.buildAuthUrl(organizationId);
  res.json({ url });
}

/** GET /api/gmail/oauth/callback — Google redirects here with ?code=...&state=organizationId */
export async function oauthCallback(req: Request, res: Response) {
  const code = String(req.query.code ?? "");
  const organizationId = String(req.query.state ?? "");
  if (!code || !organizationId) {
    throw new HttpError(400, "Missing OAuth code or state from Google's redirect.");
  }

  const session = req.session; // may be undefined; this route is intentionally not behind requireAuth
  await gmailService.connectGmailAccount({
    organizationId,
    code,
    connectedBy: session?.username ?? "unknown",
  });

  res.redirect(`${env.frontendOrigin}/inbox?connected=1`);
}

/** POST /api/gmail/disconnect */
export async function disconnect(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  await gmailService.disconnectGmailAccount(organizationId);
  res.json({ success: true });
}

/**
 * POST /api/gmail/sync — pulls latest threads from Gmail into EmailThread
 * rows, then kicks off the AI quotation pipeline (classify + extract +
 * auto-quote) for every synced thread in the background. The AI pass is
 * fire-and-forget on purpose — Gemini calls take a few seconds each and
 * sync should stay fast; results simply appear in the inbox/quotations UI
 * a little after the sync response comes back.
 */
export async function sync(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const { syncedCount, upsertedEmailThreadIds } = await gmailService.syncInbox(organizationId);
  queueAnalysis(organizationId, upsertedEmailThreadIds);
  res.json({ synced: syncedCount });
}

// Only the lightweight fields the thread-list badge needs — not the full
// extraction (rawAiResponse, attachment list, etc.), which the reading
// pane fetches separately via /api/ai-quotation/threads/:id.
const AI_QUOTATION_LIST_SELECT = {
  status: true,
  isQuotationRequest: true,
  classificationConfidence: true,
  extractionConfidence: true,
  quotedTotal: true,
  quotationId: true,
} as const;

/** GET /api/gmail/threads — list CRM-tracked threads for the inbox UI */
export async function listThreads(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const threads = await prisma.emailThread.findMany({
    where: { organizationId },
    include: {
      customer: { select: { id: true, name: true } },
      aiQuotationRequest: { select: AI_QUOTATION_LIST_SELECT },
    },
    orderBy: { lastMessageAt: "desc" },
  });
  res.json({ threads });
}

/** GET /api/gmail/threads/:id/messages — full message bodies from Gmail for the reading pane */
export async function getThreadMessages(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const thread = await prisma.emailThread.findFirst({
    where: { id: String(req.params.id), organizationId },
  });
  if (!thread) throw new HttpError(404, "Email thread not found");

  const messages = await gmailService.getThreadMessages(organizationId, thread.gmailThreadId);
  res.json({ thread, messages });
}

/** GET /api/gmail/messages/:messageId/attachments/:attachmentId — streams an attachment's bytes for download */
export async function downloadAttachment(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const messageId = String(req.params.messageId);
  const attachmentId = String(req.params.attachmentId);
  const filename = String(req.query.filename ?? "attachment");
  const mimeType = String(req.query.mimeType ?? "application/octet-stream");

  const buffer = await gmailService.getAttachment(organizationId, messageId, attachmentId);
  res.setHeader("Content-Type", mimeType);
  res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(filename)}"`);
  res.send(buffer);
}

/** PATCH /api/gmail/threads/:id — update tag/status/remark/linked customer */
export async function updateThread(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const existing = await prisma.emailThread.findFirst({
    where: { id: String(req.params.id), organizationId },
  });
  if (!existing) throw new HttpError(404, "Email thread not found");

  const parsed = updateThreadSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
  }

  const updated = await prisma.emailThread.update({
    where: { id: existing.id },
    data: parsed.data,
    include: { customer: { select: { id: true, name: true } } },
  });
  res.json({ thread: updated });
}

/**
 * POST /api/gmail/send — compose and send a brand-new email.
 * Submitted as multipart/form-data (via the `upload.array("attachments")`
 * middleware in gmail.routes.ts) so file attachments can be included; text
 * fields (to/subject/body) arrive as strings in req.body same as JSON.
 */
export async function sendEmail(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const parsed = sendEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
  }
  const attachments = toOutgoingAttachments(req.files as Express.Multer.File[] | undefined);
  const result = await gmailService.sendNewEmail(organizationId, { ...parsed.data, attachments });
  res.json({ success: true, messageId: result.id });
}

/**
 * POST /api/gmail/threads/:id/reply — reply within an existing thread.
 * Also submitted as multipart/form-data to support attachments (see
 * sendEmail above for why).
 */
export async function replyToThread(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const existing = await prisma.emailThread.findFirst({
    where: { id: String(req.params.id), organizationId },
  });
  if (!existing) throw new HttpError(404, "Email thread not found");

  const parsed = replyEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
  }

  const attachments = toOutgoingAttachments(req.files as Express.Multer.File[] | undefined);
  await gmailService.replyToThread(organizationId, {
    gmailThreadId: existing.gmailThreadId,
    ...parsed.data,
    attachments,
  });

  const updated = await prisma.emailThread.update({
    where: { id: existing.id },
    data: { status: "ANSWERED", tag: "NEW", lastMessageAt: new Date() },
    include: { customer: { select: { id: true, name: true } } },
  });

  res.json({ success: true, thread: updated });
}

/** GET /api/gmail/labels — every label in the connected mailbox (Gmail's built-ins + custom user labels). */
export async function listLabels(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const labels = await gmailService.listLabels(organizationId);
  res.json({ labels });
}

/** POST /api/gmail/labels — create a brand-new custom label, like Gmail's "Create new label". */
export async function createLabel(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const parsed = createLabelSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
  }
  const label = await gmailService.createLabel(organizationId, parsed.data);
  res.status(201).json({ label });
}

/** PATCH /api/gmail/labels/:labelId — rename and/or recolor an existing label. */
export async function updateLabel(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const labelId = String(req.params.labelId);
  const parsed = updateLabelSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
  }
  const label = await gmailService.updateLabel(organizationId, labelId, parsed.data);
  res.json({ label });
}

/** DELETE /api/gmail/labels/:labelId — delete a label from Gmail (and scrub it from cached threads). */
export async function deleteLabel(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const labelId = String(req.params.labelId);
  await gmailService.deleteLabel(organizationId, labelId);
  res.json({ success: true });
}

/** POST /api/gmail/threads/:id/labels — add/remove labels on a thread, like Gmail's label picker / drag-to-label. */
export async function modifyThreadLabels(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const existing = await prisma.emailThread.findFirst({
    where: { id: String(req.params.id), organizationId },
  });
  if (!existing) throw new HttpError(404, "Email thread not found");

  const parsed = modifyThreadLabelsSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
  }

  const result = await gmailService.modifyThreadLabels(
    organizationId,
    existing.gmailThreadId,
    parsed.data
  );

  // Keep the cached labelIds (used by the folder sidebar) in sync
  // immediately, instead of waiting for the next full "Sync".
  const newLabelIds = result.messages?.[result.messages.length - 1]?.labelIds ?? existing.labelIds;
  const updated = await prisma.emailThread.update({
    where: { id: existing.id },
    data: { labelIds: newLabelIds, isUnread: newLabelIds.includes("UNREAD") },
    include: { customer: { select: { id: true, name: true } } },
  });

  res.json({ thread: updated });
}

/** POST /api/gmail/threads/:id/trash — move a thread to Trash (Gmail's own soft-delete, reversible). */
export async function trashThread(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const existing = await prisma.emailThread.findFirst({
    where: { id: String(req.params.id), organizationId },
  });
  if (!existing) throw new HttpError(404, "Email thread not found");

  const result = await gmailService.trashThread(organizationId, existing.gmailThreadId);
  const newLabelIds = result.messages?.[result.messages.length - 1]?.labelIds ?? existing.labelIds;

  const updated = await prisma.emailThread.update({
    where: { id: existing.id },
    data: { labelIds: newLabelIds, isUnread: newLabelIds.includes("UNREAD") },
    include: { customer: { select: { id: true, name: true } } },
  });
  res.json({ thread: updated });
}

/** POST /api/gmail/threads/:id/untrash — restore a thread out of Trash back to its previous location (Gmail's "Move to Inbox" from Trash). */
export async function untrashThread(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const existing = await prisma.emailThread.findFirst({
    where: { id: String(req.params.id), organizationId },
  });
  if (!existing) throw new HttpError(404, "Email thread not found");

  const result = await gmailService.untrashThread(organizationId, existing.gmailThreadId);
  const newLabelIds = result.messages?.[result.messages.length - 1]?.labelIds ?? existing.labelIds;

  const updated = await prisma.emailThread.update({
    where: { id: existing.id },
    data: { labelIds: newLabelIds, isUnread: newLabelIds.includes("UNREAD") },
    include: { customer: { select: { id: true, name: true } } },
  });
  res.json({ thread: updated });
}

/** DELETE /api/gmail/threads/:id — permanently delete a thread (Gmail's "Delete forever", only meaningful from within Trash). Cannot be undone. */
export async function deleteThreadPermanently(req: Request, res: Response) {
  const organizationId = req.session!.organizationId;
  const existing = await prisma.emailThread.findFirst({
    where: { id: String(req.params.id), organizationId },
  });
  if (!existing) throw new HttpError(404, "Email thread not found");

  await gmailService.deleteThreadPermanently(organizationId, existing.gmailThreadId);
  await prisma.emailThread.delete({ where: { id: existing.id } });
  res.json({ success: true });
}
