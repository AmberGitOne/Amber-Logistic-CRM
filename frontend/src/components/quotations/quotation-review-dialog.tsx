"use client";

import { useEffect } from "react";
import { X, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Full-screen review of a quotation's PDF. The PDF is rendered by the
 * backend, so this just points an iframe at the proxy route; the Download
 * button hits the same route with `?download=1` to save the file.
 */
export function QuotationReviewDialog({
  quotationDbId,
  enquiryRef,
  onClose,
}: {
  quotationDbId: string;
  enquiryRef: string;
  onClose: () => void;
}) {
  const previewUrl = `/api/quotations/${quotationDbId}/pdf`;
  const downloadUrl = `${previewUrl}?download=1`;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Review quotation ${enquiryRef}`}
    >
      <div
        className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <p className="text-sm font-semibold text-foreground">Quotation {enquiryRef}</p>
          <div className="flex items-center gap-2">
            <a href={downloadUrl} download>
              <Button size="sm" variant="outline">
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </Button>
            </a>
            <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <iframe src={previewUrl} title={`Quotation ${enquiryRef}`} className="h-full w-full flex-1" />
      </div>
    </div>
  );
}
