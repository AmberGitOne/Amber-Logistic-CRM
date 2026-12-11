// Client-safe Gmail/inbox types + the backend-JSON normalizer. Split out
// from lib/api/gmail.ts (which also exports a server-only fetch function
// that imports next/headers) so client components — like the Sync button
// in InboxView — can import just the type/mapper without accidentally
// pulling a server-only module into the client bundle.

export type EmailTag = "new" | "unanswered";
export type EmailStatus = "open" | "answered" | "quotation_sent" | "follow_up" | "deal_closed";

/** Lightweight AI-quotation-pipeline summary attached to a thread, for the list badge. */
export type AiQuotationStatus =
  | "pending"
  | "not_a_quotation"
  | "extracted"
  | "quoted"
  | "needs_rate_card"
  | "failed";

export interface AiQuotationSummary {
  status: AiQuotationStatus;
  isQuotationRequest: boolean | null;
  classificationConfidence: number | null;
  extractionConfidence: number | null;
  quotedTotal: number | null;
  quotationId: string | null;
}

export interface EmailThread {
  id: string;
  gmailThreadId: string;
  subject: string;
  fromName: string | null;
  fromEmail: string;
  snippet: string;
  lastMessageAt: string;
  labelIds: string[];
  isUnread: boolean;
  tag: EmailTag;
  status: EmailStatus;
  remark: string | null;
  customer: { id: string; name: string } | null;
  aiQuotation: AiQuotationSummary | null;
}

export interface GmailStatus {
  configured: boolean;
  connected: boolean;
  emailAddress?: string;
  connectedAt?: string;
}

export interface AttachmentMeta {
  attachmentId: string;
  filename: string;
  mimeType: string;
  size: number;
}

export interface GmailLabel {
  id: string;
  name: string;
  type: "system" | "user";
  color: { backgroundColor: string; textColor: string } | null;
  messagesTotal?: number;
  messagesUnread?: number;
  threadsTotal?: number;
  threadsUnread?: number;
}

/** Gmail's fixed palette of label colors (24 pairs) — the API rejects any other hex value. */
export const GMAIL_LABEL_COLORS: { backgroundColor: string; textColor: string }[] = [
  { backgroundColor: "#fb4c2f", textColor: "#ffffff" },
  { backgroundColor: "#ffad47", textColor: "#ffffff" },
  { backgroundColor: "#fad165", textColor: "#000000" },
  { backgroundColor: "#16a766", textColor: "#ffffff" },
  { backgroundColor: "#43d692", textColor: "#ffffff" },
  { backgroundColor: "#4a86e8", textColor: "#ffffff" },
  { backgroundColor: "#a479e2", textColor: "#ffffff" },
  { backgroundColor: "#f691b3", textColor: "#ffffff" },
  { backgroundColor: "#999999", textColor: "#ffffff" },
  { backgroundColor: "#8e63ce", textColor: "#ffffff" },
  { backgroundColor: "#3c78d8", textColor: "#ffffff" },
  { backgroundColor: "#e07798", textColor: "#ffffff" },
];

export interface BackendThread {
  id: string;
  gmailThreadId: string;
  subject: string;
  fromName: string | null;
  fromEmail: string;
  snippet: string;
  lastMessageAt: string;
  labelIds: string[];
  isUnread: boolean;
  tag: string;
  status: string;
  remark: string | null;
  customer: { id: string; name: string } | null;
  aiQuotationRequest: {
    status: string;
    isQuotationRequest: boolean | null;
    classificationConfidence: number | null;
    extractionConfidence: number | null;
    quotedTotal: number | null;
    quotationId: string | null;
  } | null;
}

/** Normalizes raw backend JSON (UPPER_SNAKE_CASE enums) into the frontend's lowercase EmailThread shape. */
export function toEmailThread(t: BackendThread): EmailThread {
  return {
    id: t.id,
    gmailThreadId: t.gmailThreadId,
    subject: t.subject,
    fromName: t.fromName,
    fromEmail: t.fromEmail,
    snippet: t.snippet,
    lastMessageAt: t.lastMessageAt,
    labelIds: t.labelIds ?? [],
    isUnread: t.isUnread,
    tag: t.tag.toLowerCase() as EmailTag,
    status: t.status.toLowerCase() as EmailStatus,
    remark: t.remark,
    customer: t.customer,
    aiQuotation: t.aiQuotationRequest
      ? {
          status: t.aiQuotationRequest.status.toLowerCase() as AiQuotationStatus,
          isQuotationRequest: t.aiQuotationRequest.isQuotationRequest,
          classificationConfidence: t.aiQuotationRequest.classificationConfidence,
          extractionConfidence: t.aiQuotationRequest.extractionConfidence,
          quotedTotal: t.aiQuotationRequest.quotedTotal,
          quotationId: t.aiQuotationRequest.quotationId,
        }
      : null,
  };
}
