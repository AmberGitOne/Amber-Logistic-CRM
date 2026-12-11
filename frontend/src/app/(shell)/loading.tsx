import { PageLoader } from "@/components/shared/page-loader";

/**
 * Instant loading state for just the dashboard's content area while its
 * data loads. The sidebar/topbar come from the persistent (shell) layout
 * and are already mounted, so this only needs to fill the page body.
 */
export default function Loading() {
  return <PageLoader label="Loading dashboard" />;
}
