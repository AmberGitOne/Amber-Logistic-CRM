import LeadsList from "@/components/leads/leads-list";
import { getCurrentUser } from "@/lib/session";

export default async function LeadsPage() {
  const user = await getCurrentUser();
  const canEdit = user?.role === "ADMIN" || user?.role === "DEVELOPER_ADMIN";

  return <LeadsList canEdit={canEdit} />;
}
