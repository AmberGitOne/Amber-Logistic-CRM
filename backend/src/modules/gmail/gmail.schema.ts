import { z } from "zod";

export const updateThreadSchema = z.object({
  tag: z.enum(["NEW", "UNANSWERED"]).optional(),
  status: z.enum(["OPEN", "ANSWERED", "QUOTATION_SENT", "FOLLOW_UP", "DEAL_CLOSED"]).optional(),
  remark: z.string().trim().max(2000).optional().nullable(),
  customerId: z.string().trim().min(1).optional().nullable(),
});

export const sendEmailSchema = z.object({
  to: z.string().trim().email("A valid recipient email is required"),
  subject: z.string().trim().min(1, "Subject is required").max(300),
  body: z.string().trim().min(1, "Email body cannot be empty"),
});

export const replyEmailSchema = z.object({
  to: z.string().trim().email("A valid recipient email is required"),
  subject: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1, "Reply cannot be empty"),
});

// Gmail only accepts a fixed palette of label colors (24 background/text
// pairs) — validated loosely here as hex strings; Gmail's API itself
// rejects any color not in its palette, so a bad value surfaces as a
// clear 400 from Google rather than silently failing.
const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value like #4986e7");

export const createLabelSchema = z.object({
  name: z.string().trim().min(1, "Label name is required").max(225),
  backgroundColor: hexColor.optional(),
  textColor: hexColor.optional(),
});

export const updateLabelSchema = z.object({
  name: z.string().trim().min(1).max(225).optional(),
  backgroundColor: hexColor.optional(),
  textColor: hexColor.optional(),
});

export const modifyThreadLabelsSchema = z.object({
  addLabelIds: z.array(z.string().trim().min(1)).optional(),
  removeLabelIds: z.array(z.string().trim().min(1)).optional(),
});

export type UpdateThreadInput = z.infer<typeof updateThreadSchema>;
export type SendEmailInput = z.infer<typeof sendEmailSchema>;
export type ReplyEmailInput = z.infer<typeof replyEmailSchema>;
export type CreateLabelInput = z.infer<typeof createLabelSchema>;
export type UpdateLabelInput = z.infer<typeof updateLabelSchema>;
export type ModifyThreadLabelsInput = z.infer<typeof modifyThreadLabelsSchema>;
