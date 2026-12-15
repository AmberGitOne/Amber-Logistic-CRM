import {
  LayoutDashboard,
  FileText,
  Truck,
  Timer,
  ShieldCheck,
  MessageCircle,
  TrendingDown,
  Users,
  Settings,
  Mail,
  List,
  type LucideIcon,
} from "lucide-react";

/**
 * The 6 AI-CRM modules, directly mapped from the product architecture PDF
 * (AI_CRM_Logistics_Workflow.pdf): each module solves one of the six money
 * problems logistics companies face.
 */
export type ModuleKey =
  | "quotation"
  | "pod"
  | "detention"
  | "audit"
  | "tracking"
  | "churn"
  | "leads";

export interface ModuleMeta {
  key: ModuleKey;
  label: string;
  shortLabel: string;
  href: string;
  icon: LucideIcon;
  color: string; // css var token, e.g. mod-quotation
  softColor: string;
  problem: string;
  outcome: string;
  usp?: "USP 1" | "USP 2";
}

export const MODULES: ModuleMeta[] = [
  {
    key: "quotation",
    label: "AI Freight Quotation",
    shortLabel: "Quotation",
    href: "/quotations",
    icon: FileText,
    color: "mod-quotation",
    softColor: "mod-quotation-soft",
    problem: "Slow freight quotation",
    outcome: "Win more shipments",
    usp: "USP 1",
  },
  {
    key: "pod",
    label: "Digital POD & Invoicing",
    shortLabel: "POD & Invoicing",
    href: "/pod",
    icon: Truck,
    color: "mod-pod",
    softColor: "mod-pod-soft",
    problem: "Late proof of delivery",
    outcome: "Get paid faster",
  },
  {
    key: "detention",
    label: "Detention & Demurrage",
    shortLabel: "Detention",
    href: "/detention",
    icon: Timer,
    color: "mod-detention",
    softColor: "mod-detention-soft",
    problem: "Detention / demurrage not recovered",
    outcome: "Stop revenue leakage",
  },
  {
    key: "audit",
    label: "Carrier Invoice Audit",
    shortLabel: "Invoice Audit",
    href: "/invoice-audit",
    icon: ShieldCheck,
    color: "mod-audit",
    softColor: "mod-audit-soft",
    problem: "Carrier invoices not checked",
    outcome: "Cut operating cost",
  },
  {
    key: "tracking",
    label: "WhatsApp Shipment Tracking",
    shortLabel: "Tracking",
    href: "/tracking",
    icon: MessageCircle,
    color: "mod-tracking",
    softColor: "mod-tracking-soft",
    problem: "Customers keep asking for updates",
    outcome: "Retain customers",
  },
  {
    key: "leads",
    label: "Leads Management",
    shortLabel: "Leads",
    href: "/leads",
    icon: List,
    color: "mod-leads",
    softColor: "mod-leads-soft",
    problem: "Sales pipeline not tracked",
    outcome: "Convert more inquiries to shipments",
  },
  {
    key: "churn",
    label: "Customer Churn Alerts",
    shortLabel: "Churn Alerts",
    href: "/customers",
    icon: TrendingDown,
    color: "mod-churn",
    softColor: "mod-churn-soft",
    problem: "Silent customer churn",
    outcome: "Protect revenue",
    usp: "USP 2",
  },
];

export const moduleByKey = (key: ModuleKey) =>
  MODULES.find((m) => m.key === key)!;

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: number;
  moduleKey?: ModuleKey;
}

export const PRIMARY_NAV: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "AI Quotations", href: "/quotations", icon: FileText, moduleKey: "quotation" },
  { label: "Leads Management", href: "/leads", icon: List, moduleKey: "leads" },
  { label: "Shipment Tracking", href: "/tracking", icon: MessageCircle, moduleKey: "tracking" },
  { label: "POD & Invoicing", href: "/pod", icon: Truck, moduleKey: "pod" },
  { label: "Detention Recovery", href: "/detention", icon: Timer, moduleKey: "detention" },
  { label: "Carrier Invoice Audit", href: "/invoice-audit", icon: ShieldCheck, moduleKey: "audit" },
  { label: "Customers & Churn", href: "/customers", icon: Users, moduleKey: "churn" },
  { label: "Email Inbox", href: "/inbox", icon: Mail },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: "Settings", href: "/settings", icon: Settings },
];

/**
 * Maps a route pathname to the Topbar title/description shown for it.
 * Used by the persistent shell layout (app/(shell)/layout.tsx) so the
 * title bar updates on navigation without each page needing to render
 * its own copy of AppShell/Topbar.
 */
export interface PageMeta {
  title: string;
  description?: string;
}

export const PAGE_META: Record<string, PageMeta> = {
  "/": {
    title: "Dashboard",
    description: "One CRM, six problems solved, four business outcomes",
  },
  "/quotations": {
    title: "AI Freight Quotation",
    description: "USP 1 — Win more shipments with faster quotes",
  },
  "/tracking": {
    title: "WhatsApp Shipment Tracking",
    description: "Automatic milestone & exception alerts — no more 'where is my cargo?' calls",
  },
  "/pod": {
    title: "Digital POD & Faster Invoicing",
    description: "Top priority — photo, OCR, verify, invoice: same day instead of 10-25 days",
  },
  "/detention": {
    title: "Detention & Demurrage Recovery",
    description: "High priority — free-time timers, alerts, and digital customer approval",
  },
  "/invoice-audit": {
    title: "AI Carrier Invoice Verification",
    description: "Compare quote vs booking vs carrier invoice before paying",
  },
  "/customers": {
    title: "Customers & Churn Alerts",
    description: "USP 2 — Protect existing revenue before it quietly walks away",
  },
  "/leads": {
    title: "Leads Management",
    description: "Track and manage sales leads from email or manual entry",
  },
  "/inbox": {
    title: "Email Inbox",
    description: "Send and receive Gmail for this workspace without leaving the CRM",
  },
  "/settings": {
    title: "Settings",
    description: "Configure your AI-CRM workspace",
  },
};

/** Resolves the best PAGE_META match for a pathname (supports nested routes like /inbox/[id]). */
export function getPageMeta(pathname: string): PageMeta {
  if (PAGE_META[pathname]) return PAGE_META[pathname];
  const match = Object.keys(PAGE_META)
    .filter((p) => p !== "/" && pathname.startsWith(p))
    .sort((a, b) => b.length - a.length)[0];
  return match ? PAGE_META[match] : { title: "FreightPilot" };
}
