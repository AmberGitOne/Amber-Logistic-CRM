// Client-safe integration types, shared between the server-only initial
// fetch (lib/api/integrations.ts) and the client component that renders
// the forms + save/enable actions (components/settings/integrations-panel.tsx).

export type IntegrationType = "WHATSAPP" | "TALLY_ERP" | "CARRIER_RATES" | "ESIGNATURE";

export interface IntegrationConfig {
  type: IntegrationType;
  enabled: boolean;
  /** Secret fields (accessToken/apiKey/webhookVerifyToken) arrive masked as "••••••••" when already set. */
  config: Record<string, unknown>;
  updatedAt: string | null;
  connectedBy: string | null;
  /** WhatsApp only: the URL to paste into the Meta app's webhook settings. */
  webhookUrl?: string;
  /** WhatsApp only, when the server is set up for the "Connect WhatsApp" button. */
  embeddedSignup?: { appId: string; configId: string };
}
