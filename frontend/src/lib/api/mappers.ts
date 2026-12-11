// Converts backend Prisma UPPER_SNAKE_CASE enum values to the lower_snake /
// display formats the existing frontend UI components already expect.
// Keeping this centralized means every api/*.ts fetcher stays tiny and the
// UI components never need to change.

export function mapChannel(v: string): "email" | "whatsapp" {
  return v === "WHATSAPP" ? "whatsapp" : "email";
}

export function mapContainerType(v: string): "20ft" | "40ft" | "40ft HC" {
  if (v === "FT20") return "20ft";
  if (v === "FT40_HC") return "40ft HC";
  return "40ft";
}

export function mapShipmentMode(v: string): "sea" | "air" | "road" {
  if (v === "AIR") return "air";
  if (v === "ROAD") return "road";
  return "sea";
}

export function mapQuotationStatus(
  v: string
): "ai_drafting" | "pending_approval" | "sent" | "won" | "lost" {
  return v.toLowerCase() as never;
}

export function mapMilestone(
  v: string
):
  | "booked"
  | "picked_up"
  | "customs_cleared"
  | "vessel_departed"
  | "in_transit"
  | "arrived_port"
  | "delivered" {
  return v.toLowerCase() as never;
}

export function mapPodStatus(
  v: string
): "awaiting_photo" | "processing_ocr" | "needs_retake" | "verified" | "invoiced" {
  return v.toLowerCase() as never;
}

export function mapDetentionStatus(
  v: string
):
  | "within_free_time"
  | "alert_sent"
  | "charge_logged"
  | "customer_approved"
  | "invoiced"
  | "disputed" {
  return v.toLowerCase() as never;
}

export function mapAuditFlag(v: string): "handling" | "detention" | "port_fee" | "fx" | "none" {
  return v.toLowerCase() as never;
}

export function mapAuditStatus(v: string): "pending_review" | "approved" | "disputed" {
  return v.toLowerCase() as never;
}

export function mapChurnRisk(v: string): "healthy" | "watch" | "at_risk" | "critical" {
  return v.toLowerCase() as never;
}

export function mapCustomerTier(v: string): "enterprise" | "mid_market" | "smb" {
  return v.toLowerCase() as never;
}

export function mapActivityType(
  v: string
): "quotation" | "pod" | "detention" | "audit" | "tracking" | "churn" {
  return v.toLowerCase() as never;
}

/** Groups items by a YYYY-MM-DD date key derived from an ISO timestamp. */
export function dateKey(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toISOString().slice(0, 10);
}
