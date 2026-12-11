import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";
import { HttpError } from "@/middleware/error-handler";
import { quotationSettingsInputSchema } from "@/modules/quotations/quotation-settings.schema";

export const quotationSettingsRouter = Router();

/** Shape of a saved template; nullable text fields are empty until filled in. */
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

/** Defaults returned before an organization has saved anything — the PDF renders with these too. */
export const QUOTATION_SETTINGS_DEFAULTS: QuotationTemplate = {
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

/** GET /api/quotation-settings — the org's quotation template (defaults if never saved). */
quotationSettingsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;
    const row = await prisma.quotationSettings.findUnique({ where: { organizationId } });
    res.json({ quotationSettings: row ?? { ...QUOTATION_SETTINGS_DEFAULTS, organizationId } });
  })
);

/** PATCH /api/quotation-settings — save the template (ADMIN / DEVELOPER_ADMIN only). */
quotationSettingsRouter.patch(
  "/",
  asyncHandler(async (req, res) => {
    const { organizationId, role } = req.session!;
    if (role !== "ADMIN" && role !== "DEVELOPER_ADMIN") {
      throw new HttpError(403, "Only admins can change quotation settings");
    }

    const parsed = quotationSettingsInputSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
    }

    const row = await prisma.quotationSettings.upsert({
      where: { organizationId },
      update: parsed.data,
      create: { organizationId, ...QUOTATION_SETTINGS_DEFAULTS, ...parsed.data },
    });
    res.json({ quotationSettings: row });
  })
);
