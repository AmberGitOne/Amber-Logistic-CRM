import { Inbox, Clock, TrendingUp, Sparkles, ArrowRight } from "lucide-react";
import { PageStats } from "@/components/shared/page-stats";
import { Card, CardContent } from "@/components/ui/card";
import { getQuotations } from "@/lib/api/quotations";
import { ErrorState } from "@/components/shared/error-state";
import { QuotationLists } from "@/components/quotations/quotation-lists";

export default async function QuotationsPage() {
  const { quotations, funnel: quotationFunnel, isError, errorMessage } = await getQuotations();
  const pending = quotations.filter(
    (q) => q.status === "pending_approval" || q.status === "ai_drafting"
  );
  const history = quotations.filter(
    (q) => q.status === "sent" || q.status === "won" || q.status === "lost"
  );

  if (isError) {
    return <ErrorState message={errorMessage} />;
  }

  return (
    <div className="space-y-6">
        <PageStats
          stats={[
            { label: "Enquiries (30d)", value: `${quotationFunnel.totalEnquiries}`, icon: Inbox },
            {
              label: "Avg Response (Before)",
              value: `${quotationFunnel.avgResponseMinutesBefore} min`,
              icon: Clock,
              tone: "danger",
            },
            {
              label: "Avg Response (Now)",
              value: `${quotationFunnel.avgResponseMinutesAfter} min`,
              icon: Sparkles,
              tone: "success",
            },
            { label: "Quotes Won", value: `${quotationFunnel.won}`, icon: TrendingUp, tone: "success" },
          ]}
        />

        {/* Response time comparison */}
        <Card>
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Manual process</p>
                <p className="text-xl font-bold text-danger">45 min – 2 days</p>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">With AI-CRM</p>
                <p className="text-xl font-bold text-success">5 – 10 min</p>
              </div>
            </div>
            <p className="max-w-sm text-xs text-muted-foreground">
              &quot;10 containers, Mumbai to Dubai, best price?&quot; — 5 brokers get
              the same request. The one who replies first tends to win.
            </p>
          </CardContent>
        </Card>

        <QuotationLists pending={pending} history={history} />
      </div>
  );
}
