import { Ship, FileText, Truck, Timer, ShieldCheck, MessageCircle, TrendingDown } from "lucide-react";

const modules = [
  { icon: FileText, label: "AI Freight Quotation", color: "#93c5fd" },
  { icon: Truck, label: "Digital POD & Invoicing", color: "#6ee7b7" },
  { icon: Timer, label: "Detention Recovery", color: "#fcd34d" },
  { icon: ShieldCheck, label: "Carrier Invoice Audit", color: "#c4b5fd" },
  { icon: MessageCircle, label: "WhatsApp Tracking", color: "#5eead4" },
  { icon: TrendingDown, label: "Churn Alerts", color: "#fda4af" },
];

export function BrandPanel() {
  return (
    <div className="relative hidden flex-1 overflow-hidden bg-gradient-to-br from-[#0b3d91] via-[#123a7a] to-[#0a1f44] lg:flex lg:flex-col lg:justify-between lg:p-12">
      {/* Decorative glows, matching the dashboard hero banner */}
      <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-white/5 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 right-32 h-56 w-56 rounded-full bg-blue-400/10 blur-3xl" />
      <div className="pointer-events-none absolute left-1/3 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-teal-400/10 blur-3xl" />

      {/* Brand */}
      <div className="relative z-10 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 shadow-lg">
          <Ship className="h-6 w-6 text-white" />
        </div>
        <div>
          <p className="text-lg font-bold text-white leading-tight">FreightPilot</p>
          <p className="text-xs text-blue-200 leading-tight">AI-CRM for Logistics &amp; 3PL</p>
        </div>
      </div>

      {/* Headline */}
      <div className="relative z-10 max-w-md">
        <h1 className="text-3xl font-bold leading-tight text-white xl:text-4xl">
          Win more shipments. Get paid faster. Stop revenue leakage.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-blue-100">
          One CRM covering the six money problems logistics &amp; 3PL companies
          face — from AI-drafted freight quotations to silent customer churn
          alerts.
        </p>

        <div className="mt-8 grid grid-cols-2 gap-3">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.label}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur-sm"
              >
                <Icon className="h-4 w-4 shrink-0" style={{ color: m.color }} />
                <span className="text-xs font-medium text-white/90">{m.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer note */}
      <p className="relative z-10 text-xs text-blue-200/70">
        Access is provisioned per client company. Contact your account
        manager if you need a username or password reset.
      </p>
    </div>
  );
}
