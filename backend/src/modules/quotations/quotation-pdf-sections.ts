import type PDFKit from "pdfkit";
import { amountInWords } from "@/modules/quotations/amount-in-words";
import type { QuotationTemplate } from "@/modules/quotations/quotation-settings.routes";
import {
  INK,
  MUTED,
  RULE,
  PAGE_LEFT,
  PAGE_RIGHT,
  WIDTH,
  money,
  fmtDate,
  drawCard,
  label,
} from "@/modules/quotations/quotation-pdf-layout";

export type Template = QuotationTemplate;

export interface PdfContext {
  doc: PDFKit.PDFDocument;
  color: string;
  t: Template;
  orgName: string;
  origin: string;
  destination: string;
  containers: number;
  containerLabel: string;
  cargo: string;
  baseRate: number;
  fuelSurcharge: number;
  portCharges: number;
  margin: number;
  validUntil: Date;
  recipientCompany: string | null;
  recipientOwner: string;
  recipientEmail: string | null;
}

/** Two info cards: client on the left, commercial terms on the right. Returns the next Y. */
export function drawPartiesAndTerms(c: PdfContext, y: number): number {
  const { doc, color } = c;
  const boxH = 92;
  const half = (WIDTH - 12) / 2;
  drawCard(doc, PAGE_LEFT, y, half, boxH, color);
  drawCard(doc, PAGE_LEFT + half + 12, y, half, boxH, color);

  label(doc, "QUOTE TO — CLIENT", PAGE_LEFT + 10, y + 9, color);
  doc.font("Helvetica-Bold").fontSize(10.5).fillColor(INK).text(c.recipientCompany ?? c.recipientOwner, PAGE_LEFT + 10, y + 22, {
    width: half - 20,
  });
  const toLines = [c.recipientCompany ? `Attn: ${c.recipientOwner}` : null, c.recipientEmail].filter(Boolean).join("\n");
  if (toLines) doc.font("Helvetica").fontSize(8.5).fillColor(INK).text(toLines, PAGE_LEFT + 10, doc.y + 2, { width: half - 20 });

  const tx = PAGE_LEFT + half + 22;
  label(doc, "COMMERCIAL TERMS — THIS OFFER", tx, y + 9, color);
  const rows: [string, string][] = [
    ["Payment", "As per terms below"],
    ["Route", `${c.origin} → ${c.destination}`],
    ["Price basis", "Freight as quoted"],
    ["Valid until", fmtDate(c.validUntil)],
  ];
  let ty = y + 22;
  for (const [key, value] of rows) {
    doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(key, tx, ty, { width: 70 });
    doc.font("Helvetica").fontSize(8).fillColor(INK).text(value, tx + 72, ty, { width: half - 92 });
    ty += 15;
  }
  return y + boxH + 14;
}

/** Place of supply / tax basis / currency / validity strip. Returns the next Y. */
export function drawSupplyStrip(c: PdfContext, y: number): number {
  const { doc, color, t } = c;
  const h = 40;
  drawCard(doc, PAGE_LEFT, y, WIDTH, h, RULE);
  const cells: [string, string][] = [
    ["PLACE OF SUPPLY", c.destination],
    ["TAX BASIS", t.gstPercent > 0 ? `${t.taxLabel} · applicable` : "Not applicable"],
    ["CURRENCY", "INR"],
    ["VALIDITY", `${t.validityDays} days`],
  ];
  const cellW = WIDTH / cells.length;
  cells.forEach(([key, value], i) => {
    const x = PAGE_LEFT + i * cellW + 10;
    doc.font("Helvetica-Bold").fontSize(6.5).fillColor(color).text(key, x, y + 8, { characterSpacing: 0.4 });
    doc.font("Helvetica-Bold").fontSize(9).fillColor(INK).text(value, x, y + 20, { width: cellW - 16 });
  });
  return y + h + 14;
}

/** Line-item table with a coloured header row. Returns the Y below the item row. */
export function drawItemTable(c: PdfContext, y: number): number {
  const { doc, color, t } = c;
  const cols = {
    no: { x: PAGE_LEFT, w: 24, label: "#", align: "left" as const },
    desc: { x: PAGE_LEFT + 24, w: 190, label: "DESCRIPTION OF GOODS", align: "left" as const },
    pack: { x: PAGE_LEFT + 214, w: 80, label: "CONTAINER", align: "left" as const },
    qty: { x: PAGE_LEFT + 294, w: 50, label: "QTY", align: "right" as const },
    rate: { x: PAGE_LEFT + 344, w: 80, label: "RATE", align: "right" as const },
    gst: { x: PAGE_LEFT + 424, w: 40, label: `${t.taxLabel} %`, align: "right" as const },
    amt: { x: PAGE_LEFT + 464, w: WIDTH - 464, label: "AMOUNT", align: "right" as const },
  };

  doc.rect(PAGE_LEFT, y, WIDTH, 20).fill(color);
  for (const col of Object.values(cols)) {
    doc.font("Helvetica-Bold").fontSize(7).fillColor("#ffffff").text(col.label, col.x + 4, y + 7, {
      width: col.w - 8,
      align: col.align,
      characterSpacing: 0.3,
    });
  }
  y += 20;

  const rowH = 36;
  const amount = c.baseRate + c.fuelSurcharge + c.portCharges + c.margin;
  const rate = Math.round(c.baseRate / Math.max(1, c.containers));
  doc.rect(PAGE_LEFT, y, WIDTH, rowH).strokeColor(RULE).lineWidth(0.5).stroke();
  doc.font("Helvetica").fontSize(9).fillColor(INK).text("1", cols.no.x + 6, y + 8, { width: cols.no.w - 8 });
  doc.font("Helvetica-Bold").fontSize(9).fillColor(INK).text(c.cargo, cols.desc.x + 4, y + 6, { width: cols.desc.w - 8 });
  doc.font("Helvetica").fontSize(7.5).fillColor(MUTED).text(`${c.origin} → ${c.destination}`, cols.desc.x + 4, y + 22, {
    width: cols.desc.w - 8,
  });
  doc.font("Helvetica").fontSize(8.5).fillColor(INK).text(c.containerLabel, cols.pack.x + 4, y + 8, { width: cols.pack.w - 8 });
  doc.text(String(c.containers), cols.qty.x, y + 8, { width: cols.qty.w - 4, align: "right" });
  doc.text(money(rate), cols.rate.x, y + 8, { width: cols.rate.w - 4, align: "right" });
  doc.text(t.gstPercent ? `${t.gstPercent}` : "—", cols.gst.x, y + 8, { width: cols.gst.w - 4, align: "right" });
  doc.font("Helvetica-Bold").text(money(amount), cols.amt.x, y + 8, { width: cols.amt.w - 4, align: "right" });
  return y + rowH + 12;
}

/** Amount in words on the left; subtotal, tax and the highlighted grand total on the right. */
export function drawTotals(c: PdfContext, y: number): number {
  const { doc, color, t } = c;
  const subtotal = c.baseRate + c.fuelSurcharge + c.portCharges + c.margin;
  const tax = Math.round((subtotal * t.gstPercent) / 100);
  const grand = subtotal + tax;

  doc.font("Helvetica-Bold").fontSize(8.5).fillColor(INK).text("Amount in words: ", PAGE_LEFT, y, {
    continued: true,
    width: 270,
  });
  doc.font("Helvetica-Oblique").text(amountInWords(grand));

  const x = PAGE_RIGHT - 230;
  const row = (name: string, value: string) => {
    doc.font("Helvetica").fontSize(9).fillColor(INK).text(name, x, y, { width: 110 });
    doc.text(value, x + 110, y, { width: 120, align: "right" });
    y += 14;
  };
  row("Subtotal", money(subtotal));
  if (t.gstPercent > 0) row(`${t.taxLabel} @ ${t.gstPercent}%`, money(tax));

  y += 4;
  doc.roundedRect(x - 8, y - 2, 238, 30, 3).fill(color);
  doc.font("Helvetica-Bold").fontSize(10).fillColor("#ffffff").text("Quotation total", x, y + 7, { width: 110 });
  doc.font("Helvetica-Bold").fontSize(13).text(money(grand), x + 90, y + 6, { width: 140, align: "right" });
  return y + 44;
}

/** Bank details, notes and terms, each a labelled block flowing down the page. */
export function drawBlocks(c: PdfContext, y: number): number {
  const { doc, t } = c;
  const blocks: [string, string | null][] = [
    ["Bank details for payment", t.bankDetails],
    ["Notes", t.notesText],
    ["Terms & conditions", t.termsText],
  ];
  for (const [title, body] of blocks) {
    if (!body) continue;
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor(INK).text(title, PAGE_LEFT, y, { width: WIDTH });
    doc.font("Helvetica").fontSize(8).fillColor(INK).text(body, PAGE_LEFT, doc.y + 2, { width: WIDTH });
    y = doc.y + 8;
  }
  return y;
}

/** Signatory block bottom-right and the optional footer line. */
export function drawSignatureAndFooter(c: PdfContext): void {
  const { doc, t } = c;
  const sigY = 690;
  if (t.signatoryName) {
    doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(`For ${c.orgName}`, PAGE_RIGHT - 200, sigY - 14, {
      width: 200,
      align: "right",
    });
    if (t.signatureDataUrl) {
      try {
        const base64 = t.signatureDataUrl.split(",")[1] ?? "";
        // Fit the signature in a 180x60 box, bottom-aligned on the signature line.
        doc.image(Buffer.from(base64, "base64"), PAGE_RIGHT - 180, sigY - 30, { fit: [180, 56], align: "right", valign: "bottom" });
      } catch {
        // A corrupt signature image must not break the quotation; the line is still drawn.
      }
    }
    doc.moveTo(PAGE_RIGHT - 200, sigY + 20).lineTo(PAGE_RIGHT, sigY + 20).strokeColor(RULE).stroke();
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor(INK).text(t.signatoryName, PAGE_RIGHT - 200, sigY + 24, {
      width: 200,
      align: "right",
    });
    if (t.signatoryTitle) {
      doc.font("Helvetica").fontSize(7.5).fillColor(MUTED).text(t.signatoryTitle, PAGE_RIGHT - 200, doc.y, {
        width: 200,
        align: "right",
      });
    }
  }
  if (t.footerText) {
    doc.font("Helvetica").fontSize(7.5).fillColor(MUTED).text(t.footerText, PAGE_LEFT, 790, {
      width: WIDTH,
      align: "center",
    });
  }
}
