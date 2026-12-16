export const LEAD_STATUS_LABELS = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUOTATION_SENT: "Quotation Sent",
  FOLLOW_UP: "Follow-up",
  DEAL_CLOSED: "Deal Closed",
  LOST: "Lost",
} as const;

export type LeadStatus = keyof typeof LEAD_STATUS_LABELS;

export const LEAD_SOURCE_LABELS = { EMAIL: "Email", WHATSAPP: "WhatsApp", MANUAL: "Manual" } as const;

export const LEAD_MODE_LABELS = { SEA: "Sea", AIR: "Air", ROAD: "Road" } as const;

export const LEAD_CONTAINER_LABELS = { FT20: "20ft", FT40: "40ft", FT40_HC: "40ft HC" } as const;

/** A lead as returned by the backend's /api/leads endpoints. */
export interface Lead {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  origin: string | null;
  destination: string | null;
  containers: number | null;
  containerType: keyof typeof LEAD_CONTAINER_LABELS | null;
  mode: keyof typeof LEAD_MODE_LABELS | null;
  cargo: string | null;
  incoterms: string | null;
  targetShipmentDate: string | null;
  value: number | null;
  status: LeadStatus;
  source: keyof typeof LEAD_SOURCE_LABELS;
  notes: string | null;
  createdAt: string;
  emailThread: { id: string; subject: string } | null;
  quotation: { id: string; enquiryRef: string } | null;
}
