import { apiFetch } from "@/lib/api/client";
import type { QuotationTemplate } from "@/lib/quotation-settings-types";

/** Server-only initial fetch for the Settings page's Quotation Settings tab. Falls back to defaults on error. */
export async function getQuotationTemplate(): Promise<{
  template: QuotationTemplate;
  isError: boolean;
  errorMessage?: string;
}> {
  const result = await apiFetch<{ quotationSettings: QuotationTemplate }>("/api/quotation-settings");
  return {
    template: result.data?.quotationSettings ?? DEFAULT_TEMPLATE,
    isError: result.isError,
    errorMessage: result.errorMessage,
  };
}

const DEFAULT_TEMPLATE: QuotationTemplate = {
  logoDataUrl: null,
  tagline: null,
  addressLines: null,
  phone: null,
  email: null,
  website: null,
  quotePrefix: "Q",
  validityDays: 15,
  gstPercent: 0,
  taxLabel: "GST",
  signatoryName: null,
  signatoryTitle: null,
  signatureDataUrl: null,
  accentColor: "#E8772E",
  bankDetails: null,
  termsText: null,
  notesText: null,
  footerText: null,
};
