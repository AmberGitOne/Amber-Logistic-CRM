"use client";

import { useState } from "react";
import { Mail, MessageSquare, Sparkles, Check, Pencil, FileText } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { QuotationStatusBadge } from "@/components/shared/status-badge";
import { DeleteQuotationButton } from "@/components/quotations/delete-quotation-button";
import { EditQuotationForm } from "@/components/quotations/edit-quotation-form";
import { QuotationReviewDialog } from "@/components/quotations/quotation-review-dialog";
import { formatINR, timeAgo } from "@/lib/utils";
import type { QuotationEnquiry } from "@/lib/types";

/**
 * One AI-drafted enquiry in the "AI Enquiry Inbox". Holds its own editing
 * state so the Edit button opens the inline form for just this quote, and
 * saving swaps the displayed figures to the server-confirmed values.
 */
export function PendingQuotationCard({
  initial,
  canDelete,
}: {
  initial: QuotationEnquiry;
  canDelete: boolean;
}) {
  const [quote, setQuote] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  return (
    <div className="rounded-xl border border-border p-4 transition-colors hover:border-blue-200 hover:bg-accent/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mod-quotation-soft">
            {quote.channel === "whatsapp" ? (
              <MessageSquare className="h-4 w-4 text-mod-quotation" />
            ) : (
              <Mail className="h-4 w-4 text-mod-quotation" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              {quote.customer}{" "}
              <span className="font-normal text-muted-foreground">· {quote.id}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {quote.origin} → {quote.destination} · {quote.containers}x {quote.containerType} ·{" "}
              {quote.cargo}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Received {timeAgo(quote.receivedAt)} via{" "}
              {quote.channel === "whatsapp" ? "WhatsApp" : "Email"}
            </p>
          </div>
        </div>
        <QuotationStatusBadge status={quote.status} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-muted/60 p-3 sm:grid-cols-4">
        <Figure label="Base rate" value={quote.baseRate} />
        <Figure label="Fuel surcharge" value={quote.fuelSurcharge} />
        <Figure label="Port charges" value={quote.portCharges} />
        <Figure label="Margin" value={quote.margin} />
      </div>

      {!editing && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-mod-quotation" />
            <span className="text-xs text-muted-foreground">AI confidence</span>
            <div className="w-24">
              <Progress value={quote.aiConfidence} />
            </div>
            <span className="text-xs font-semibold">{quote.aiConfidence}%</span>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-sm font-bold text-foreground">Total: {formatINR(quote.totalQuote)}</p>
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button size="sm" variant="outline" onClick={() => setReviewing(true)}>
              <FileText className="h-3.5 w-3.5" />
              Review
            </Button>
            <Button size="sm">
              <Check className="h-3.5 w-3.5" />
              Approve & Send
            </Button>
            {canDelete && <DeleteQuotationButton dbId={quote.dbId} enquiryRef={quote.id} />}
          </div>
        </div>
      )}

      {reviewing && (
        <QuotationReviewDialog
          quotationDbId={quote.dbId}
          enquiryRef={quote.id}
          onClose={() => setReviewing(false)}
        />
      )}

      {editing && (
        <EditQuotationForm
          quotation={quote}
          onCancel={() => setEditing(false)}
          onSaved={(updated) => {
            setQuote((prev) => ({ ...prev, ...updated }));
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold">{formatINR(value)}</p>
    </div>
  );
}
