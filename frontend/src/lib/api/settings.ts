import { apiFetch } from "@/lib/api/client";

export interface OrganizationSettings {
  id: string;
  name: string;
  gstin: string | null;
  primaryPort: string | null;
  defaultMarginPercent: number | null;
  detentionAlertHours: number | null;
  churnAlertThresholdPercent: number | null;
}

export async function getSettings(): Promise<{
  settings: OrganizationSettings | null;
  isError: boolean;
  errorMessage?: string;
}> {
  const result = await apiFetch<{ organization: OrganizationSettings }>("/api/settings");

  return {
    settings: result.data?.organization ?? null,
    isError: result.isError,
    errorMessage: result.errorMessage,
  };
}
