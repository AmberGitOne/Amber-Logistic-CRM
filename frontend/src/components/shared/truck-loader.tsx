import { Truck } from "lucide-react";
import { cn } from "@/lib/utils";

const SIZES = {
  xs: { box: "h-4 w-7", icon: "h-3 w-3" },
  sm: { box: "h-5 w-9", icon: "h-3.5 w-3.5" },
  md: { box: "h-7 w-14", icon: "h-5 w-5" },
  lg: { box: "h-10 w-20", icon: "h-7 w-7" },
} as const;

/**
 * Logistics-themed loading indicator: a small truck drives back and forth
 * across a dashed "road", used in place of a generic spinner wherever the
 * app is waiting on an action to complete (e.g. trash/restore/delete in the
 * inbox). Purely CSS-driven (see globals.css's `truck-loader-*` keyframes)
 * so it's cheap enough to drop inline inside a small button.
 */
export function TruckLoader({
  size = "sm",
  className,
  label,
}: {
  size?: keyof typeof SIZES;
  className?: string;
  label?: string;
}) {
  const { box, icon } = SIZES[size];
  return (
    <span className={cn("inline-flex items-center gap-2", className)} role="status" aria-label={label ?? "Loading"}>
      <span className={cn("relative overflow-hidden rounded-full bg-muted/60", box)}>
        {/* Dashed road */}
        <span
          className="truck-loader-track absolute inset-x-0 bottom-[3px] h-[2px] opacity-60"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, var(--mod-tracking) 0 5px, transparent 5px 9px)",
          }}
        />
        {/* Truck driving across */}
        <span className="truck-loader-vehicle absolute inset-y-0 left-1/2 flex items-center">
          <Truck className={cn(icon, "text-mod-tracking")} strokeWidth={2.25} />
        </span>
      </span>
      {label && <span className="text-xs font-medium text-muted-foreground">{label}</span>}
    </span>
  );
}
