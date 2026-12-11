import { apiFetch } from "@/lib/api/client";
import type { RateCard } from "@/lib/rate-card-types";

/** Server-only initial fetch for the Settings page's Rate Card panel. */
export async function getRateCards(): Promise<{
  rateCards: RateCard[];
  isError: boolean;
  errorMessage?: string;
}> {
  const result = await apiFetch<{ rateCards: RateCard[] }>("/api/rate-cards");
  return {
    rateCards: result.data?.rateCards ?? [],
    isError: result.isError,
    errorMessage: result.errorMessage,
  };
}
