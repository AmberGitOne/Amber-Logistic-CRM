import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MODULES } from "@/config/modules";

export function ModuleGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {MODULES.map((mod) => {
        const Icon = mod.icon;
        return (
          <Link key={mod.key} href={mod.href}>
            <Card className="group h-full p-5 transition-all hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `var(--${mod.softColor})` }}
                >
                  <Icon className="h-[22px] w-[22px]" style={{ color: `var(--${mod.color})` }} />
                </div>
                {mod.usp && (
                  <Badge variant="primary" className="text-[10px]">
                    {mod.usp}
                  </Badge>
                )}
              </div>
              <h3 className="mt-3 text-sm font-semibold text-foreground">{mod.label}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Problem: <span className="text-foreground/80">{mod.problem}</span>
              </p>
              <div className="mt-3 flex items-center justify-between">
                <span
                  className="text-xs font-semibold"
                  style={{ color: `var(--${mod.color})` }}
                >
                  {mod.outcome}
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}
