import { z } from "zod";

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Accent colour must be a hex value like #E8772E");

// A logo is stored inline as a base64 data URL, so cap it to keep the row small.
const MAX_LOGO_CHARS = 700_000; // ~500 KB of image data
const logoDataUrl = z
  .string()
  .max(MAX_LOGO_CHARS, "Logo is too large — please use an image under 500 KB")
  .regex(/^data:image\/(png|jpeg|jpg);base64,/, "Logo must be a PNG or JPEG image");

// Signatures follow the same rules as the logo, with a tighter size cap.
const MAX_SIGNATURE_CHARS = 400_000; // ~300 KB of image data
const signatureDataUrl = z
  .string()
  .max(MAX_SIGNATURE_CHARS, "Signature is too large — please use an image under 300 KB")
  .regex(/^data:image\/(png|jpeg|jpg);base64,/, "Signature must be a PNG or JPEG image");

const optionalText = (max: number) => z.string().trim().max(max).optional().nullable();

export const quotationSettingsInputSchema = z.object({
  logoDataUrl: logoDataUrl.optional().nullable(),
  tagline: optionalText(200),
  addressLines: optionalText(600),
  phone: optionalText(60),
  email: optionalText(120),
  website: optionalText(120),
  quotePrefix: z.string().trim().min(1, "Quote prefix is required").max(20).regex(/^[A-Za-z0-9/_-]+$/, "Use letters, numbers, / _ or -"),
  validityDays: z.coerce.number().int().min(1, "Validity must be at least 1 day").max(365),
  gstPercent: z.coerce.number().int().min(0).max(100),
  taxLabel: z.string().trim().min(1).max(20),
  signatoryName: optionalText(120),
  signatoryTitle: optionalText(120),
  signatureDataUrl: signatureDataUrl.optional().nullable(),
  accentColor: hexColor,
  bankDetails: optionalText(1000),
  termsText: optionalText(3000),
  notesText: optionalText(1000),
  footerText: optionalText(500),
});

export type QuotationSettingsInput = z.infer<typeof quotationSettingsInputSchema>;
