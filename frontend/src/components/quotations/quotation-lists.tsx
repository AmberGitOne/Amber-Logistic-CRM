"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { QuotationStatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { DeleteQuotationButton } from "@/components/quotations/delete-quotation-button";
import { PendingQuotationCard } from "@/components/quotations/pending-quotation-card";
import { formatINR } from "@/lib/utils";
import type { QuotationEnquiry } from "@/lib/types";

/** Text a quotation can be found by. */
function searchText(q: QuotationEnquiry): string {
  return [q.id, q.customer, q.origin, q.destination, q.cargo, q.salesRep, q.containerType]
    .join(" ")
    .toLowerCase();
}

/** The AI enquiry inbox and recent-quotations table, filtered by one search box. */
export function QuotationLists({
  pending,
  history,
}: {
  pending: QuotationEnquiry[];
  history: QuotationEnquiry[];
}) {
  const [search, setSearch] = useState("");
  const needle = search.trim().toLowerCase();
  const matches = (q: QuotationEnquiry) => !needle || searchText(q).includes(needle);
  const shownPending = pending.filter(matches);
  const shownHistory = history.filter(matches);

  return (
    <>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search quotations by reference, customer, route, cargo or sales rep…"
          aria-label="Search quotations"
          className="bg-card pl-9"
        />
      </div>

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
          {shownPending.map((q) => (
            <PendingQuotationCard key={q.dbId} initial={q} />
          ))}
          {shownPending.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {needle ? "No quotations awaiting review match your search." : "Nothing waiting for review."}
            </p>
          )}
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
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shownHistory.map((q) => (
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
                    <td className="px-5 py-3 text-right">
                      <DeleteQuotationButton dbId={q.dbId} enquiryRef={q.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shownHistory.length === 0 && (
              <p className="px-5 py-8 text-center text-sm text-muted-foreground">
                {needle ? "No quotations match your search." : "No sent, won or lost quotations yet."}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </>
  );
}
