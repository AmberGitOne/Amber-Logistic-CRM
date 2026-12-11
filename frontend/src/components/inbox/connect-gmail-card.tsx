"use client";

import { Mail, AlertTriangle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { GmailStatus } from "@/lib/gmail-types";

export function ConnectGmailCard({ status }: { status: GmailStatus }) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center gap-4 px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-mod-tracking-soft">
          <Mail className="h-6 w-6 text-mod-tracking" />
        </div>
        <div>
          <p className="text-base font-semibold text-foreground">Connect your Gmail inbox</p>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            Send and receive quotation emails, follow-ups and customer replies without ever
            leaving the CRM. Tag threads as New or Unanswered, track status, and add internal
            remarks for your team.
          </p>
        </div>

        {!status.configured ? (
          <div className="flex max-w-md items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-left text-sm text-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Gmail isn&apos;t configured on the server yet. An admin needs to add
              <code className="mx-1 rounded bg-black/5 px-1 py-0.5 text-xs">GOOGLE_CLIENT_ID</code>
              /
              <code className="mx-1 rounded bg-black/5 px-1 py-0.5 text-xs">GOOGLE_CLIENT_SECRET</code>
              to the backend&apos;s environment (see <code>backend/.env.example</code> for
              step-by-step setup instructions).
            </span>
          </div>
        ) : (
          <a href="/api/gmail/connect" className={cn(buttonVariants({ variant: "default" }))}>
            <Mail className="h-4 w-4" />
            Connect Gmail Account
          </a>
        )}
      </CardContent>
    </Card>
  );
}
