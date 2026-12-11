"use client";

import { LineChart, Line, ResponsiveContainer, YAxis } from "recharts";
import type { WeeklyVolume, ChurnRisk } from "@/lib/types";

const riskColor: Record<ChurnRisk, string> = {
  healthy: "#16a34a",
  watch: "#d97706",
  at_risk: "#dc2626",
  critical: "#dc2626",
};

export function VolumeSparkline({
  data,
  risk,
}: {
  data: WeeklyVolume[];
  risk: ChurnRisk;
}) {
  return (
    <div className="h-12 w-28">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <YAxis hide domain={["dataMin - 1", "dataMax + 1"]} />
          <Line
            type="monotone"
            dataKey="shipments"
            stroke={riskColor[risk]}
            strokeWidth={2}
            dot={{ r: 2.5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
