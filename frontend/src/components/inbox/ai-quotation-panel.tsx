"use client";

import { useEffect, useState } from "react";
import { Sparkles, Loader2, RefreshCw, ArrowRight, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";

interface AiQuotationDetail {
  status: string;
  isQuotationRequest: boolean | null;
  classificationConfidence: number | null;
  classificationReason: string | null;
  extractedOrigin: string | null;
  extractedDestination: string | null;
  extractedContainers: number | null;
  extractedContainerType: string | null;
  extractedMode: string | null;
  extractedCargo: string | null;
  extractedWeight: string | null;
  extractedIncoterms: string | null;
  extractedTargetShipmentDate: string | null;
  extractedSpecialRequirements: string | null;
  extractionConfidence: number | null;
  attachmentsAnalyzed: string[];
  quotedBaseRate: number | null;
  quotedFuelSurcharge: number | null;
  quotedPortCharges: number | null;
  quotedMargin: number | null;
  quotedTotal: number | null;
  pricingNote: string | null;
  errorMessage: string | null;
  matchedRateCard: { origin: string; destination: string } | null;
  quotation: { id: string; enquiryRef: string; status: string; totalQuote: number } | null;
}

const STATUS_META: Record<string, { label: string; variant: "default" | "success" | "warning" | "danger" | "info" }> = {
  pending: { label: "Analyzing…", variant: "info" },
  not_a_quotation: { label: "Not a quotation request", variant: "default" },
  extracted: { label: "Requirements extracted", variant: "info" },
  quoted: { label: "AI quote drafted", variant: "success" },
  needs_rate_card: { label: "Needs rate card", variant: "warning" },
  failed: { label: "Analysis failed", variant: "danger" },
};

const CONTAINER_LABELS: Record<string, string> = { FT20: "20ft", FT40: "40ft", FT40_HC: "40ft HC" };

/**
 * Shown in the inbox reading pane for every thread: surfaces what Gemini
 * decided about this email (quotation request or not), the extracted
 * shipment requirements, and the auto-computed quote if one was drafted.
 * Fetches lazily (only once a thread is selected) and offers a manual
 * "Re-analyze" action for retrying after a rate card fix, etc.
 */
export function AiQuotationPanel({ emailThreadId }: { emailThreadId: string }) {
  // Note: this component is remounted via key={thread.id} in the parent
  // (ThreadDetail), same pattern as the message list, so state naturally
  // resets to the initial `undefined` on thread switch without needing to
  // reset it manually inside the effect.
  const [detail, setDetail] = useState<AiQuotationDetail | null | undefined>(undefined);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/ai-quotation/threads/${emailThreadId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setDetail(data.aiQuotationRequest ?? null);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [emailThreadId]);

  async function handleRetry() {
    setRetrying(true);
    try {
      const res = await fetch(`/api/ai-quotation/threads/${emailThreadId}/retry`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setDetail(data.aiQuotationRequest ?? null);
    } finally {
      setRetrying(false);
    }
  }

  if (detail === undefined) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Checking AI analysis…
      </div>
    );
  }

  if (!detail) return null; // Gemini not configured, or thread skipped (Sent/Drafts/Trash/Spam)

  const statusKey = detail.status.toLowerCase();
  const meta = STATUS_META[statusKey] ?? STATUS_META.pending;

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-mod-quotation" />
          <span className="text-xs font-semibold text-foreground">AI Quotation Analysis</span>
          <Badge variant={meta.variant}>{meta.label}</Badge>
        </div>
        <Button size="sm" variant="ghost" onClick={handleRetry} disabled={retrying}>
          <RefreshCw className={retrying ? "h-3 w-3 animate-spin" : "h-3 w-3"} />
          Re-analyze
        </Button>
      </div>

      {detail.classificationReason && (
        <p className="text-xs text-muted-foreground">{detail.classificationReason}</p>
      )}

      {statusKey === "failed" && detail.errorMessage && (
        <div className="flex items-start gap-2 rounded-md border border-danger/20 bg-danger-soft px-2.5 py-2 text-xs text-danger">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {detail.errorMessage}
        </div>
      )}

      {detail.isQuotationRequest && (
        <>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs sm:grid-cols-3">
            {detail.extractedOrigin && (
              <KV label="Origin" value={detail.extractedOrigin} />
            )}
            {detail.extractedDestination && (
              <KV label="Destination" value={detail.extractedDestination} />
            )}
            {detail.extractedContainers != null && (
              <KV
                label="Containers"
                value={`${detail.extractedContainers}x ${
                  detail.extractedContainerType ? CONTAINER_LABELS[detail.extractedContainerType] : ""
                }`}
              />
            )}
            {detail.extractedMode && <KV label="Mode" value={detail.extractedMode} />}
            {detail.extractedCargo && <KV label="Cargo" value={detail.extractedCargo} />}
            {detail.extractedWeight && <KV label="Weight" value={detail.extractedWeight} />}
            {detail.extractedIncoterms && <KV label="Incoterms" value={detail.extractedIncoterms} />}
            {detail.extractedTargetShipmentDate && (
              <KV
                label="Target ship date"
                value={new Date(detail.extractedTargetShipmentDate).toLocaleDateString()}
              />
            )}
          </div>

          {detail.extractedSpecialRequirements && (
            <p className="rounded-md bg-card px-2.5 py-1.5 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Special requirements: </span>
              {detail.extractedSpecialRequirements}
            </p>
          )}

          {detail.attachmentsAnalyzed.length > 0 && (
            <p className="text-[11px] text-muted-foreground">
              Read from attachments: {detail.attachmentsAnalyzed.join(", ")}
            </p>
          )}

          {statusKey === "needs_rate_card" && detail.pricingNote && (
            <div className="flex items-start gap-2 rounded-md border border-warning/20 bg-warning-soft px-2.5 py-2 text-xs text-warning">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {detail.pricingNote}
            </div>
          )}

          {statusKey === "quoted" && detail.quotedTotal != null && (
            <div className="flex items-center justify-between gap-2 rounded-md bg-mod-quotation-soft px-2.5 py-2">
              <div className="text-xs text-foreground">
                <p className="font-semibold">AI-drafted quote: {formatINR(detail.quotedTotal)}</p>
                {detail.quotation && (
                  <p className="text-muted-foreground">{detail.quotation.enquiryRef}</p>
                )}
              </div>
              {detail.quotation && (
                <a
                  href="/quotations"
                  className="flex items-center gap-1 text-xs font-medium text-mod-quotation hover:underline"
                >
                  View in Quotations
                  <ArrowRight className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function KV({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="font-medium text-foreground">{value}</p>
    </div>
  );
}
