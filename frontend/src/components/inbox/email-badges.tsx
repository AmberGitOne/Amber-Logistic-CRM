import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { EmailTag, EmailStatus, AiQuotationSummary } from "@/lib/gmail-types";

const tagConfig: Record<EmailTag, { label: string; variant: "info" | "warning" }> = {
  new: { label: "New", variant: "info" },
  unanswered: { label: "Unanswered", variant: "warning" },
};

export function EmailTagBadge({ tag }: { tag: EmailTag }) {
  const conf = tagConfig[tag] ?? tagConfig.new;
  return <Badge variant={conf.variant}>{conf.label}</Badge>;
}

export const STATUS_LABELS: Record<EmailStatus, string> = {
  open: "Open",
  answered: "Answered",
  quotation_sent: "Quotation Sent",
  follow_up: "Follow-up",
  deal_closed: "Deal Closed",
};

const statusVariant: Record<EmailStatus, "default" | "success" | "info" | "warning"> = {
  open: "default",
  answered: "success",
  quotation_sent: "info",
  follow_up: "warning",
  deal_closed: "success",
};

export function EmailStatusBadge({ status }: { status: EmailStatus }) {
  const variant = statusVariant[status] ?? statusVariant.open;
  const label = STATUS_LABELS[status] ?? STATUS_LABELS.open;
  return <Badge variant={variant}>{label}</Badge>;
}

/** Small badge shown in the thread list once the AI pipeline has classified a thread as a quotation request. */
export function AiQuotationBadge({ aiQuotation }: { aiQuotation: AiQuotationSummary | null }) {
  if (!aiQuotation || !aiQuotation.isQuotationRequest) return null;

  const isQuoted = aiQuotation.status === "quoted";
  return (
    <Badge variant={isQuoted ? "success" : "info"}>
      <Sparkles className="h-3 w-3" />
      {isQuoted ? "AI Quoted" : "Quotation Request"}
    </Badge>
  );
}
