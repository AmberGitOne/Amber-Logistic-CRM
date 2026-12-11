"use client";

import { useState } from "react";
import { Building2, Bell, Plug, Users2, ShieldCheck, FileText, Ship } from "lucide-react";
import { QuotationSettingsForm } from "@/components/settings/quotation-settings-form";
import type { QuotationTemplate } from "@/lib/quotation-settings-types";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CompanyProfileForm } from "@/components/settings/company-profile-form";
import { IntegrationsPanel } from "@/components/settings/integrations-panel";
import { RateCardPanel } from "@/components/settings/rate-card-panel";
import { ErrorState } from "@/components/shared/error-state";
import type { OrganizationSettings } from "@/lib/api/settings";
import type { IntegrationConfig } from "@/lib/integration-types";
import type { RateCard } from "@/lib/rate-card-types";

type SectionKey = "profile" | "roles" | "integrations" | "quotation" | "rate_card" | "alerts" | "audit";

interface SectionMeta {
  key: SectionKey;
  icon: LucideIcon;
  title: string;
  desc: string;
  /** Sections without a built panel yet show a simple "coming soon" state when selected. */
  implemented: boolean;
}

// Defined here (inside this Client Component) rather than passed in as a
// prop from the Server Component page — Lucide icon components are React
// function components, and functions/classes can't be serialized across
// the server→client boundary. The page only passes plain, serializable
// data (settings/integrations/canEdit) as props.
const SECTIONS: SectionMeta[] = [
  {
    key: "profile",
    icon: Building2,
    title: "Company Profile",
    desc: "Business name, branches, GSTIN and billing address",
    implemented: true,
  },
  {
    key: "roles",
    icon: Users2,
    title: "Roles & Permissions",
    desc: "Sales, operations, accounts — role-based access per the architecture guardrails",
    implemented: false,
  },
  {
    key: "integrations",
    icon: Plug,
    title: "Integrations",
    desc: "WhatsApp Business API, Tally/ERP, carrier rate feeds, e-signature",
    implemented: true,
  },
  {
    key: "quotation",
    icon: FileText,
    title: "Quotation Template",
    desc: "Logo, company details, numbering, tax, bank details and terms on every quotation PDF",
    implemented: true,
  },
  {
    key: "rate_card",
    icon: Ship,
    title: "Rate Card",
    desc: "Base freight pricing per lane — powers the AI email-to-quote pipeline",
    implemented: true,
  },
  {
    key: "alerts",
    icon: Bell,
    title: "Alert Thresholds",
    desc: "Detention free-time buffer, churn decline threshold (20-30%)",
    implemented: false,
  },
  {
    key: "audit",
    icon: ShieldCheck,
    title: "Audit Log",
    desc: "What the AI read and decided — human approval history",
    implemented: false,
  },
];

export function SettingsSections({
  settings,
  settingsError,
  settingsErrorMessage,
  integrations,
  integrationsError,
  integrationsErrorMessage,
  rateCards,
  rateCardsError,
  rateCardsErrorMessage,
  quotationTemplate,
  canEdit,
}: {
  settings: OrganizationSettings | null;
  settingsError: boolean;
  settingsErrorMessage?: string;
  integrations: IntegrationConfig[];
  integrationsError: boolean;
  integrationsErrorMessage?: string;
  rateCards: RateCard[];
  rateCardsError: boolean;
  rateCardsErrorMessage?: string;
  quotationTemplate: QuotationTemplate;
  canEdit: boolean;
}) {
  const sections = SECTIONS;
  const [active, setActive] = useState<SectionKey>("profile");
  const activeSection = sections.find((s) => s.key === active)!;

  return (
    <>
      <div className="space-y-4 lg:col-span-1">
        {sections.map((s) => {
          const Icon = s.icon;
          const isActive = s.key === active;
          return (
            <button key={s.key} onClick={() => setActive(s.key)} className="block w-full text-left">
              <Card
                className={cn(
                  "p-4 transition-colors",
                  isActive ? "border-primary ring-1 ring-primary/30" : "hover:bg-muted/40"
                )}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                      isActive ? "bg-primary text-primary-foreground" : "bg-accent text-primary"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{s.title}</p>
                    <p className="text-xs text-muted-foreground">{s.desc}</p>
                  </div>
                </div>
              </Card>
            </button>
          );
        })}
      </div>

      <div className="lg:col-span-2">
        {activeSection.key === "profile" &&
          (settingsError || !settings ? (
            <ErrorState message={settingsErrorMessage} />
          ) : (
            <CompanyProfileForm initialSettings={settings} canEdit={canEdit} />
          ))}

        {activeSection.key === "integrations" &&
          (integrationsError ? (
            <ErrorState message={integrationsErrorMessage} />
          ) : (
            <IntegrationsPanel initialIntegrations={integrations} canEdit={canEdit} />
          ))}

        {activeSection.key === "quotation" && (
          <QuotationSettingsForm initial={quotationTemplate} canEdit={canEdit} />
        )}

        {activeSection.key === "rate_card" &&
          (rateCardsError ? (
            <ErrorState message={rateCardsErrorMessage} />
          ) : (
            <RateCardPanel initialRateCards={rateCards} canEdit={canEdit} />
          ))}

        {!activeSection.implemented && (
          <Card className="flex min-h-[300px] flex-col items-center justify-center gap-2 p-8 text-center">
            <p className="text-sm font-semibold text-foreground">{activeSection.title}</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              This section is coming soon. {activeSection.desc}
            </p>
          </Card>
        )}
      </div>
    </>
  );
}

export type { SectionKey, SectionMeta };
