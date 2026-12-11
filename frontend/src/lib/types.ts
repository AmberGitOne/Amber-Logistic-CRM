// Shared domain types for the Logistics AI-CRM frontend (mock data layer).

export type QuotationStatus = "ai_drafting" | "pending_approval" | "sent" | "won" | "lost";

export interface QuotationEnquiry {
  id: string;
  /** Database primary key — used for API calls (edit/approve). `id` above is the human-facing enquiry ref. */
  dbId: string;
  customer: string;
  channel: "email" | "whatsapp";
  origin: string;
  destination: string;
  containers: number;
  containerType: "20ft" | "40ft" | "40ft HC";
  cargo: string;
  receivedAt: string; // ISO
  status: QuotationStatus;
  aiConfidence: number; // 0-100
  baseRate: number;
  fuelSurcharge: number;
  portCharges: number;
  margin: number;
  totalQuote: number;
  respondTimeMinutes?: number;
  competitorBeatUs?: boolean;
  salesRep: string;
}

export type ShipmentMilestone =
  | "booked"
  | "picked_up"
  | "customs_cleared"
  | "vessel_departed"
  | "in_transit"
  | "arrived_port"
  | "delivered";

export interface MilestoneEvent {
  milestone: ShipmentMilestone;
  label: string;
  timestamp: string;
  completed: boolean;
  exception?: string;
}

export interface Shipment {
  id: string;
  reference: string;
  customer: string;
  customerPhone?: string;
  origin: string;
  destination: string;
  containers: number;
  containerType: "20ft" | "40ft" | "40ft HC";
  mode: "sea" | "air" | "road";
  currentMilestone: ShipmentMilestone;
  milestones: MilestoneEvent[];
  eta: string;
  hasException: boolean;
  exceptionNote?: string;
  value: number;
  lastWhatsappSentAt?: string;
}

export type PodStatus = "awaiting_photo" | "processing_ocr" | "needs_retake" | "verified" | "invoiced";

export interface PodRecord {
  id: string;
  shipmentRef: string;
  customer: string;
  driver: string;
  route: string;
  deliveredAt: string;
  status: PodStatus;
  ocrConfidence: number;
  signaturePresent: boolean;
  stampPresent: boolean;
  invoiceAmount: number;
  daysToInvoice: number; // simulated
  photoUrl?: string;
}

export type DetentionStatus = "within_free_time" | "alert_sent" | "charge_logged" | "customer_approved" | "invoiced" | "disputed";

export interface DetentionCase {
  id: string;
  containerNo: string;
  customer: string;
  port: string;
  gateInDate: string;
  freeDays: number;
  freeTimeExpiresAt: string;
  daysUsed: number;
  dailyRate: number;
  extraCharge: number;
  status: DetentionStatus;
  shippingLine: string;
}

export type AuditFlag = "handling" | "detention" | "port_fee" | "fx" | "none";

export interface CarrierInvoiceAudit {
  id: string;
  carrier: string;
  bookingRef: string;
  customer: string;
  quotedAmount: number;
  invoicedAmount: number;
  difference: number;
  flags: AuditFlag[];
  status: "pending_review" | "approved" | "disputed";
  receivedAt: string;
}

export type ChurnRisk = "healthy" | "watch" | "at_risk" | "critical";

export interface WeeklyVolume {
  week: string;
  shipments: number;
}

export interface Customer {
  id: string;
  name: string;
  logoSeed: string;
  tier: "enterprise" | "mid_market" | "smb";
  accountOwner: string;
  weeklyVolumes: WeeklyVolume[];
  baselineVolume: number;
  currentVolume: number;
  changePercent: number;
  risk: ChurnRisk;
  lastContact: string;
  monthlyRevenue: number;
  openComplaints: number;
}

export interface ActivityItem {
  id: string;
  type: "quotation" | "pod" | "detention" | "audit" | "tracking" | "churn";
  message: string;
  timestamp: string;
  actor?: string;
}

export interface KpiTrendPoint {
  label: string;
  quotes: number;
  revenue: number;
  recovered: number;
}
