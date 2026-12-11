import { apiFetch } from "@/lib/api/client";
import type { IntegrationConfig } from "@/lib/integration-types";

export type { IntegrationType, IntegrationConfig } from "@/lib/integration-types";

/** Server-only initial fetch for the Settings page's Integrations panel. */
export async function getIntegrations(): Promise<{
  integrations: IntegrationConfig[];
  isError: boolean;
  errorMessage?: string;
}> {
  const result = await apiFetch<{ integrations: IntegrationConfig[] }>("/api/integrations");
  return {
    integrations: result.data?.integrations ?? [],
    isError: result.isError,
    errorMessage: result.errorMessage,
  };
}
