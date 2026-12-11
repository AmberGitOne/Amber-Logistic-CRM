import { WifiOff, RefreshCw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Shown on a CRM page when the backend could not be reached. This is a
 * server component, so "Retry" is a plain link back to the same page
 * (triggers a fresh server render / re-fetch) rather than client state.
 */
export function ErrorState({
  title = "We couldn't load this page",
  message = "The server may be starting up or temporarily unreachable.",
  retryHref,
}: {
  title?: string;
  message?: string;
  /** Defaults to "." (the current path) so Retry re-requests this page. */
  retryHref?: string;
}) {
  return (
    <Card className="border-danger/20">
      <CardContent className="flex flex-col items-center gap-4 px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft">
          <WifiOff className="h-6 w-6 text-danger" />
        </div>
        <div>
          <p className="text-base font-semibold text-foreground">{title}</p>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{message}</p>
        </div>
        <a
          href={retryHref ?? "."}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </a>
      </CardContent>
    </Card>
  );
}
