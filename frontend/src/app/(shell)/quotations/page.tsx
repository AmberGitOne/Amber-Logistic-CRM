import { Inbox, Clock, TrendingUp, Sparkles, ArrowRight } from "lucide-react";
import { PageStats } from "@/components/shared/page-stats";
import { QuotationStatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/utils";
import { getQuotations } from "@/lib/api/quotations";
import { ErrorState } from "@/components/shared/error-state";
import { DeleteQuotationButton } from "@/components/quotations/delete-quotation-button";
import { getCurrentUser } from "@/lib/session";
import { PendingQuotationCard } from "@/components/quotations/pending-quotation-card";

export default async function QuotationsPage() {
  const [{ quotations, funnel: quotationFunnel, isError, errorMessage }, user] = await Promise.all([
    getQuotations(),
    getCurrentUser(),
  ]);
  const canDelete = user?.role === "ADMIN" || user?.role === "DEVELOPER_ADMIN";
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

        {/* AI enquiry inbox */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>AI Enquiry Inbox</CardTitle>
              <CardDescription>
                Drafted automatically from email & WhatsApp enquiries — approve to send
              </CardDescription>
            </div>
            <Badge variant="info">{pending.length} need review</Badge>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {pending.map((q) => (
              <PendingQuotationCard key={q.dbId} initial={q} canDelete={canDelete} />
            ))}
          </CardContent>
        </Card>

        {/* Recent quote history */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Quotations</CardTitle>
            <CardDescription>Sent, won and lost — including response time</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-5 py-3 font-medium">Customer</th>
                    <th className="px-5 py-3 font-medium">Lane</th>
                    <th className="px-5 py-3 font-medium">Response Time</th>
                    <th className="px-5 py-3 font-medium">Quote Value</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    {canDelete && <th className="px-5 py-3 text-right font-medium">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {history.map((q) => (
                    <tr
                      key={q.id}
                      className="border-b border-border last:border-0 hover:bg-muted/40"
                    >
                      <td className="px-5 py-3">
                        <p className="font-medium text-foreground">{q.customer}</p>
                        <p className="text-xs text-muted-foreground">{q.salesRep}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted-foreground">
                        {q.origin} → {q.destination}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={
                            (q.respondTimeMinutes ?? 0) <= 15
                              ? "font-semibold text-success"
                              : "font-semibold text-danger"
                          }
                        >
                          {q.respondTimeMinutes} min
                        </span>
                        {q.competitorBeatUs && (
                          <span className="ml-1.5 text-[10px] text-danger">
                            (competitor beat us)
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 font-medium">{formatINR(q.totalQuote)}</td>
                      <td className="px-5 py-3">
                        <QuotationStatusBadge status={q.status} />
                      </td>
                      {canDelete && (
                        <td className="px-5 py-3 text-right">
                          <DeleteQuotationButton dbId={q.dbId} enquiryRef={q.id} />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
  );
}
