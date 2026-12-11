import { Router } from "express";
import multer from "multer";
import { asyncHandler } from "@/common/async-handler";
import { requireAuth } from "@/middleware/auth";
import * as gmailController from "@/modules/gmail/gmail.controller";

export const gmailRouter = Router();

// In-memory storage: files are forwarded straight to the Gmail API as a
// MIME attachment and never written to disk. 25MB per file matches
// Gmail's own attachment limit.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

// The OAuth callback is hit by a top-level browser redirect from Google,
// not an XHR/fetch from our own frontend, so it can't carry an
// Authorization header — it relies on the `state` param (set to the
// organizationId when we built the consent URL) instead of requireAuth.
gmailRouter.get("/oauth/callback", asyncHandler(gmailController.oauthCallback));

// Everything else requires a valid session, same as the rest of the API.
gmailRouter.use(requireAuth);

gmailRouter.get("/status", asyncHandler(gmailController.getStatus));
gmailRouter.get("/oauth/url", asyncHandler(gmailController.getOAuthUrl));
gmailRouter.post("/disconnect", asyncHandler(gmailController.disconnect));
gmailRouter.post("/sync", asyncHandler(gmailController.sync));
gmailRouter.get("/threads", asyncHandler(gmailController.listThreads));
gmailRouter.get("/threads/:id/messages", asyncHandler(gmailController.getThreadMessages));
gmailRouter.get(
  "/messages/:messageId/attachments/:attachmentId",
  asyncHandler(gmailController.downloadAttachment)
);
gmailRouter.patch("/threads/:id", asyncHandler(gmailController.updateThread));
gmailRouter.post(
  "/threads/:id/reply",
  upload.array("attachments", 10),
  asyncHandler(gmailController.replyToThread)
);
gmailRouter.post("/send", upload.array("attachments", 10), asyncHandler(gmailController.sendEmail));

// Label management — mirrors Gmail's own "Create new label" / rename /
// delete / apply-to-thread actions, backed by the real Gmail Labels API.
gmailRouter.get("/labels", asyncHandler(gmailController.listLabels));
gmailRouter.post("/labels", asyncHandler(gmailController.createLabel));
gmailRouter.patch("/labels/:labelId", asyncHandler(gmailController.updateLabel));
gmailRouter.delete("/labels/:labelId", asyncHandler(gmailController.deleteLabel));
gmailRouter.post("/threads/:id/labels", asyncHandler(gmailController.modifyThreadLabels));

// Trash / delete — mirrors Gmail's own trash can icon (move to Trash),
// "Move to Inbox" (untrash, shown only while viewing Trash), and "Delete
// forever" (permanent, only shown while viewing Trash).
gmailRouter.post("/threads/:id/trash", asyncHandler(gmailController.trashThread));
gmailRouter.post("/threads/:id/untrash", asyncHandler(gmailController.untrashThread));
gmailRouter.delete("/threads/:id", asyncHandler(gmailController.deleteThreadPermanently));
