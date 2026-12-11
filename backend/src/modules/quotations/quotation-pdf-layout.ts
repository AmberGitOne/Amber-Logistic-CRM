import type PDFKit from "pdfkit";

/** Shared colours and page geometry for the quotation PDF. */
export const INK = "#0f172a";
export const MUTED = "#64748b";
export const RULE = "#cbd5e1";
export const PAGE_LEFT = 40;
export const PAGE_RIGHT = 555;
export const WIDTH = PAGE_RIGHT - PAGE_LEFT;

/** Money in Indian grouping. Helvetica (pdfkit's built-in font) can't draw ₹, so "Rs." is used. */
export function money(value: number): string {
  return `Rs. ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value)}`;
}

/** Long date like "07 December 2026". */
export function fmtDate(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "long", year: "numeric" }).format(d);
}

/** Only accept well-formed hex colours; anything else falls back to the default accent. */
export function safeAccent(hex: string): string {
  return /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : "#E8772E";
}

/** Rounded bordered card used behind the info panels. */
export function drawCard(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number,
  borderColor: string
) {
  doc.roundedRect(x, y, w, h, 4).lineWidth(0.8).strokeColor(borderColor).stroke();
}

/** Small caps-style section label, e.g. "QUOTE TO — CLIENT". */
export function label(doc: PDFKit.PDFDocument, text: string, x: number, y: number, color: string) {
  doc.font("Helvetica-Bold").fontSize(7).fillColor(color).text(text, x, y, { characterSpacing: 0.6 });
}
