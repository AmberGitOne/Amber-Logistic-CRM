import PDFDocument from "pdfkit";
import { prisma } from "@/config/prisma";
import { HttpError } from "@/middleware/error-handler";
import { QUOTATION_SETTINGS_DEFAULTS } from "@/modules/quotations/quotation-settings.routes";
import { INK, MUTED, PAGE_LEFT, PAGE_RIGHT, fmtDate, safeAccent } from "@/modules/quotations/quotation-pdf-layout";
import {
  drawPartiesAndTerms,
  drawSupplyStrip,
  drawItemTable,
  drawTotals,
  drawBlocks,
  drawSignatureAndFooter,
  type PdfContext,
  type Template,
} from "@/modules/quotations/quotation-pdf-sections";


/**
 * Renders a quotation as an A4 PDF using the organization's template
 * (Settings → Quotation Settings) and company profile. Recipient details
 * come from the linked Customer when there is one, otherwise from the
 * email sender's name and address.
 */
export async function buildQuotationPdf(
  organizationId: string,
  quotationId: string
): Promise<{ buffer: Buffer; filename: string }> {
  const quotation = await prisma.quotation.findFirst({
    where: { id: quotationId, organizationId },
    include: { customer: true, aiQuotationRequest: { include: { emailThread: true } } },
  });
  if (!quotation) throw new HttpError(404, "Quotation not found");

  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!org) throw new HttpError(404, "Organization not found");

  const saved = await prisma.quotationSettings.findUnique({ where: { organizationId } });
  const t: Template = { ...QUOTATION_SETTINGS_DEFAULTS, ...(saved ?? {}) };
  const color = safeAccent(t.accentColor);

  const thread = quotation.aiQuotationRequest?.emailThread ?? null;
  const issued = new Date();
  const validUntil = new Date(issued.getTime() + t.validityDays * 86400000);

  const doc = new PDFDocument({ size: "A4", margin: 40 });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const finished = new Promise<void>((resolve) => doc.on("end", () => resolve()));

  const ctx: PdfContext = {
    doc,
    color,
    t,
    orgName: org.name,
    origin: quotation.origin,
    destination: quotation.destination,
    containers: quotation.containers,
    containerLabel: CONTAINER_LABELS[quotation.containerType] ?? quotation.containerType,
    cargo: quotation.cargo || "Freight charges",
    baseRate: quotation.baseRate,
    fuelSurcharge: quotation.fuelSurcharge,
    portCharges: quotation.portCharges,
    margin: quotation.margin,
    validUntil,
    recipientCompany: quotation.customer?.name ?? null,
    recipientOwner: thread?.fromName ?? quotation.customerName,
    recipientEmail: thread?.fromEmail ?? null,
  };

  // HEADER: logo and company on the left, title box and meta on the right.
  let nameX = PAGE_LEFT;
  if (t.logoDataUrl) {
    try {
      const base64 = t.logoDataUrl.split(",")[1] ?? "";
      doc.image(Buffer.from(base64, "base64"), PAGE_LEFT, 36, { fit: [64, 64] });
      nameX = PAGE_LEFT + 76;
    } catch {
      nameX = PAGE_LEFT; // a corrupt logo must not break the quotation
    }
  }

  doc.font("Helvetica-Bold").fontSize(17).fillColor(INK).text(org.name, nameX, 38, { width: 300 });
  if (t.tagline) {
    doc.font("Helvetica").fontSize(7.5).fillColor(color).text(t.tagline.toUpperCase(), nameX, doc.y + 2, {
      width: 300,
      characterSpacing: 0.6,
    });
  }
  const addressLines = [t.addressLines, org.gstin ? `GSTIN ${org.gstin}` : null, t.phone, t.email]
    .filter(Boolean)
    .join("\n");
  if (addressLines) {
    doc.font("Helvetica").fontSize(8.5).fillColor(INK).text(addressLines, nameX, doc.y + 4, { width: 300 });
  }
  const leftBottom = doc.y;

  doc.roundedRect(PAGE_RIGHT - 150, 36, 150, 26, 3).lineWidth(1.4).strokeColor(color).stroke();
  doc.font("Helvetica-Bold").fontSize(13).fillColor(color).text("QUOTATION", PAGE_RIGHT - 150, 44, {
    width: 150,
    align: "center",
  });
  doc.font("Helvetica-Bold").fontSize(7.5).fillColor(color).text(
    org.gstin ? "DOMESTIC SUPPLY · GST APPLICABLE" : "COMMERCIAL QUOTATION",
    PAGE_RIGHT - 240,
    68,
    { width: 240, align: "right" }
  );

  const meta: [string, string][] = [
    ["No.", `${t.quotePrefix}/${quotation.enquiryRef}`],
    ["Date", fmtDate(issued)],
    ["Valid until", fmtDate(validUntil)],
    ["Your enquiry", `${quotation.enquiryRef} · ${quotation.channel === "WHATSAPP" ? "by WhatsApp" : "by email"}`],
  ];
  if (t.signatoryName) meta.push(["Prepared by", t.signatoryName]);
  let my = 84;
  for (const [key, value] of meta) {
    doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(key, PAGE_RIGHT - 240, my, { width: 120, align: "right" });
    doc.font("Helvetica-Bold").fontSize(8).fillColor(INK).text(value, PAGE_RIGHT - 115, my, { width: 115, align: "right" });
    my += 12;
  }

  const ruleY = Math.max(leftBottom, my) + 6;
  doc.moveTo(PAGE_LEFT, ruleY).lineTo(PAGE_RIGHT, ruleY).lineWidth(2).strokeColor(color).stroke();
  let y = ruleY + 12;

  // BODY: parties, supply strip, items, totals, blocks, signature.
  y = drawPartiesAndTerms(ctx, y);
  y = drawSupplyStrip(ctx, y);
  y = drawItemTable(ctx, y);
  y = drawTotals(ctx, y);
  drawBlocks(ctx, y);
  drawSignatureAndFooter(ctx);

  doc.end();
  await finished;

  const safeRef = quotation.enquiryRef.replace(/[^A-Za-z0-9-]/g, "_");
  return { buffer: Buffer.concat(chunks), filename: `${safeRef}.pdf` };
}

const CONTAINER_LABELS: Record<string, string> = { FT20: "20ft", FT40: "40ft", FT40_HC: "40ft HC" };
