"use client";

import { useEffect } from "react";
import { AlertOctagon, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Root error boundary — catches any unexpected render-time exception that
 * isn't already handled by a page's own `isError` check (e.g. a bug while
 * rendering a successful response). Next.js requires error.tsx to be a
 * Client Component.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error);
  }, [error]);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-6">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft">
          <AlertOctagon className="h-6 w-6 text-danger" />
        </div>
        <div>
          <p className="text-base font-semibold text-foreground">Something went wrong</p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            An unexpected error occurred while loading this page. You can try again, or
            contact support if the problem continues.
          </p>
        </div>
        <Button onClick={() => reset()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </Button>
      </div>
    </div>
  );
}
