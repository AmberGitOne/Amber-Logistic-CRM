import { Truck, Cloud, Ship } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Full-page logistics-themed loading scene: a truck drives back and forth
 * along a highway under a couple of drifting clouds, with a pulsing
 * "Loading…" caption underneath. Used as every route's `loading.tsx` under
 * the (shell) layout so switching pages in the sidebar shows an animated,
 * on-brand scene instead of a blank white screen while the next page's
 * server data loads.
 *
 * Deliberately NOT a tiny spinner — it fills the content area (the
 * sidebar/topbar stay mounted from the persistent shell layout, so only
 * this area needs to feel alive) and is purely CSS-animated (see the
 * `page-loader-*` keyframes in globals.css) so it's cheap to mount/unmount
 * on every navigation.
 */
export function PageLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-[70vh] w-full items-center justify-center">
      <div className="flex flex-col items-center gap-6">
        <div className="relative h-40 w-72 overflow-hidden rounded-2xl bg-gradient-to-b from-[#dbeafe] via-[#eff6ff] to-[#f0fdfa] shadow-inner sm:w-80">
          {/* Drifting clouds */}
          <Cloud
            className="page-loader-cloud absolute left-6 top-5 h-6 w-6 text-white drop-shadow-sm"
            fill="white"
          />
          <Cloud
            className="page-loader-cloud absolute right-8 top-9 h-4 w-4 text-white drop-shadow-sm"
            style={{ animationDelay: "-2.5s" }}
            fill="white"
          />

          {/* Distant ship on the horizon — ties the scene to the product's logistics theme */}
          <Ship className="absolute right-6 bottom-14 h-5 w-5 text-mod-tracking/40" />

          {/* Highway */}
          <div className="absolute inset-x-0 bottom-0 h-14 bg-[#334155]">
            <div
              className="page-loader-road absolute left-0 right-0 top-1/2 h-[3px] -translate-y-1/2"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, #fbbf24 0 22px, transparent 22px 34px)",
              }}
            />
          </div>

          {/* Truck driving back and forth along the highway */}
          <div className="page-loader-vehicle absolute bottom-[30px] left-1/2 -translate-x-1/2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary shadow-lg">
              <Truck className="h-5 w-5 text-primary-foreground" strokeWidth={2.25} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <span className="flex items-end gap-0.5 pb-0.5">
            <span className="page-loader-dot h-1.5 w-1.5 rounded-full bg-mod-tracking" />
            <span
              className="page-loader-dot h-1.5 w-1.5 rounded-full bg-mod-tracking"
              style={{ animationDelay: "0.15s" }}
            />
            <span
              className="page-loader-dot h-1.5 w-1.5 rounded-full bg-mod-tracking"
              style={{ animationDelay: "0.3s" }}
            />
          </span>
        </div>
      </div>
    </div>
  );
}

export function PageLoaderCard({ label, className }: { label?: string; className?: string }) {
  return (
    <div className={cn("rounded-xl border border-border bg-card", className)}>
      <PageLoader label={label} />
    </div>
  );
}
