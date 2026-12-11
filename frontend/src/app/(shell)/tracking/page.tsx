import { TrackingView } from "@/components/tracking/tracking-view";
import { getShipments } from "@/lib/api/tracking";
import { getCurrentUser } from "@/lib/session";
import { ErrorState } from "@/components/shared/error-state";

export default async function TrackingPage() {
  const [{ shipments, stats, isError, errorMessage }, user] = await Promise.all([
    getShipments(),
    getCurrentUser(),
  ]);

  if (isError) {
    return <ErrorState message={errorMessage} />;
  }

  const canEdit = user?.role === "ADMIN" || user?.role === "DEVELOPER_ADMIN";

  return <TrackingView shipments={shipments} stats={stats} canEdit={canEdit} />;
}
