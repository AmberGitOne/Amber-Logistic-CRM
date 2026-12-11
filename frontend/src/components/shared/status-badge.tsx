import { Badge } from "@/components/ui/badge";
import type {
  QuotationStatus,
  PodStatus,
  DetentionStatus,
  ChurnRisk,
} from "@/lib/types";

const quotationLabels: Record<QuotationStatus, { label: string; variant: "default" | "success" | "warning" | "danger" | "info" }> = {
  ai_drafting: { label: "AI Drafting", variant: "info" },
  pending_approval: { label: "Pending Approval", variant: "warning" },
  sent: { label: "Sent", variant: "default" },
  won: { label: "Won", variant: "success" },
  lost: { label: "Lost", variant: "danger" },
};

export function QuotationStatusBadge({ status }: { status: QuotationStatus }) {
  const conf = quotationLabels[status];
  return <Badge variant={conf.variant}>{conf.label}</Badge>;
}

const podLabels: Record<PodStatus, { label: string; variant: "default" | "success" | "warning" | "danger" | "info" }> = {
  awaiting_photo: { label: "Awaiting Photo", variant: "default" },
  processing_ocr: { label: "Processing OCR", variant: "info" },
  needs_retake: { label: "Needs Retake", variant: "warning" },
  verified: { label: "Verified", variant: "success" },
  invoiced: { label: "Invoiced", variant: "success" },
};

export function PodStatusBadge({ status }: { status: PodStatus }) {
  const conf = podLabels[status];
  return <Badge variant={conf.variant}>{conf.label}</Badge>;
}

const detentionLabels: Record<DetentionStatus, { label: string; variant: "default" | "success" | "warning" | "danger" | "info" }> = {
  within_free_time: { label: "Within Free Time", variant: "success" },
  alert_sent: { label: "Alert Sent", variant: "warning" },
  charge_logged: { label: "Charge Logged", variant: "info" },
  customer_approved: { label: "Customer Approved", variant: "info" },
  invoiced: { label: "Invoiced", variant: "success" },
  disputed: { label: "Disputed", variant: "danger" },
};

export function DetentionStatusBadge({ status }: { status: DetentionStatus }) {
  const conf = detentionLabels[status];
  return <Badge variant={conf.variant}>{conf.label}</Badge>;
}

const churnLabels: Record<ChurnRisk, { label: string; variant: "default" | "success" | "warning" | "danger" | "info" }> = {
  healthy: { label: "Healthy", variant: "success" },
  watch: { label: "On Watch", variant: "warning" },
  at_risk: { label: "At Risk", variant: "danger" },
  critical: { label: "Critical", variant: "danger" },
};

export function ChurnRiskBadge({ risk }: { risk: ChurnRisk }) {
  const conf = churnLabels[risk];
  return <Badge variant={conf.variant}>{conf.label}</Badge>;
}
