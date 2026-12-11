// Client-safe type for the Quotation Settings template. Mirrors the backend's
// QuotationTemplate; kept separate so client components don't import the
// server-only fetch helpers.
export interface QuotationTemplate {
  logoDataUrl: string | null;
  tagline: string | null;
  addressLines: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  quotePrefix: string;
  validityDays: number;
  gstPercent: number;
  taxLabel: string;
  signatoryName: string | null;
  signatoryTitle: string | null;
  signatureDataUrl: string | null;
  accentColor: string;
  bankDetails: string | null;
  termsText: string | null;
  notesText: string | null;
  footerText: string | null;
}
