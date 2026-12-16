"use client";

import { useState } from "react";
import { MessageCircle, FileSpreadsheet, Ship, PenTool } from "lucide-react";
import { IntegrationCard, type FieldDef } from "@/components/settings/integration-card";
import { WhatsappConnect } from "@/components/settings/whatsapp-connect";
import type { IntegrationConfig, IntegrationType } from "@/lib/integration-types";

const WHATSAPP_FIELDS: FieldDef[] = [
  { key: "phoneNumberId", label: "Phone Number ID", placeholder: "1234567890" },
  { key: "businessAccountId", label: "Business Account ID", placeholder: "9876543210" },
  { key: "accessToken", label: "Access Token", type: "password", placeholder: "EAAxxxxxxxxxxxx" },
  {
    key: "webhookVerifyToken",
    label: "Webhook Verify Token",
    type: "password",
    placeholder: "any-random-string",
  },
  {
    key: "appSecret",
    label: "App Secret (for incoming messages)",
    type: "password",
    placeholder: "Meta app → App settings → Basic",
  },
];

const TALLY_FIELDS: FieldDef[] = [
  { key: "apiEndpoint", label: "Tally API Endpoint", placeholder: "http://localhost:9000" },
  { key: "apiKey", label: "API Key", type: "password" },
  { key: "syncFrequencyHours", label: "Sync Frequency (hours)", type: "number", placeholder: "24" },
];

const CARRIER_FIELDS: FieldDef[] = [
  { key: "carrierName", label: "Carrier Name", placeholder: "Maersk, CMA CGM, MSC…" },
  { key: "apiEndpoint", label: "Rate API Endpoint", placeholder: "https://api.carrier.com/rates" },
  { key: "apiKey", label: "API Key", type: "password" },
];

const ESIGNATURE_FIELDS: FieldDef[] = [
  {
    key: "provider",
    label: "Provider",
    type: "select",
    options: [
      { value: "docusign", label: "DocuSign" },
      { value: "adobe_sign", label: "Adobe Sign" },
      { value: "zoho_sign", label: "Zoho Sign" },
      { value: "other", label: "Other" },
    ],
  },
  { key: "accountId", label: "Account ID", placeholder: "acct-xxxxxxxx" },
  { key: "apiKey", label: "API Key", type: "password" },
];

const INTEGRATION_META: Record<
  IntegrationType,
  { icon: typeof MessageCircle; title: string; description: string; fields: FieldDef[] }
> = {
  WHATSAPP: {
    icon: MessageCircle,
    title: "WhatsApp Business API",
    description:
      "Milestone updates to customers, and incoming enquiries turned into leads and AI quotations",
    fields: WHATSAPP_FIELDS,
  },
  TALLY_ERP: {
    icon: FileSpreadsheet,
    title: "Tally / ERP",
    description: "Sync invoices and ledger entries with your accounting system",
    fields: TALLY_FIELDS,
  },
  CARRIER_RATES: {
    icon: Ship,
    title: "Carrier Rate Feeds",
    description: "Pull live freight rates directly from shipping line APIs",
    fields: CARRIER_FIELDS,
  },
  ESIGNATURE: {
    icon: PenTool,
    title: "E-Signature",
    description: "Collect digital customer approvals for detention/demurrage charges",
    fields: ESIGNATURE_FIELDS,
  },
};

export function IntegrationsPanel({
  initialIntegrations,
  canEdit,
}: {
  initialIntegrations: IntegrationConfig[];
  canEdit: boolean;
}) {
  const [integrations, setIntegrations] = useState(initialIntegrations);

  function handleUpdated(updated: IntegrationConfig) {
    setIntegrations((prev) => prev.map((i) => (i.type === updated.type ? updated : i)));
  }

  return (
    <div className="space-y-4">
      {integrations.map((integration) => {
        const meta = INTEGRATION_META[integration.type];
        return (
          <IntegrationCard
            key={integration.type}
            type={integration.type}
            icon={meta.icon}
            title={meta.title}
            description={meta.description}
            fields={meta.fields}
            integration={integration}
            canEdit={canEdit}
            onUpdated={handleUpdated}
            {...(integration.type === "WHATSAPP"
              ? {
                  header: (
                    <WhatsappConnect integration={integration} canEdit={canEdit} onUpdated={handleUpdated} />
                  ),
                  // With the Connect button available, manual setup is the fallback.
                  fieldsToggleLabel: integration.embeddedSignup ? "Or set up manually (advanced)" : undefined,
                }
              : {})}
          />
        );
      })}
    </div>
  );
}
