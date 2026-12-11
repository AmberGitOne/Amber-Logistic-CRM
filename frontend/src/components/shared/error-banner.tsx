import { AlertTriangle } from "lucide-react";

/**
 * A compact inline warning banner — used when part of a page's data failed
 * to load but we can still render something useful (e.g. stats failed but
 * we don't want to blank the whole page).
 */
export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
