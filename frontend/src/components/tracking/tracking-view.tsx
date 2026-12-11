"use client";

import { useState } from "react";
import { MessageCircle, AlertTriangle, Package, CheckCircle2, Plus } from "lucide-react";
import { PageStats } from "@/components/shared/page-stats";
import { MilestoneTimeline } from "@/components/tracking/milestone-timeline";
import { WhatsAppPreview } from "@/components/tracking/whatsapp-preview";
import { AddShipmentForm } from "@/components/tracking/add-shipment-form";
import { ShipmentUpdatePanel } from "@/components/tracking/shipment-update-panel";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatDate } from "@/lib/utils";
import type { Shipment } from "@/lib/types";
import type { TrackingStats } from "@/lib/api/tracking";

interface TrackingViewProps {
  shipments: Shipment[];
  stats: TrackingStats;
  canEdit: boolean;
}

export function TrackingView({ shipments: initialShipments, stats, canEdit }: TrackingViewProps) {
  const [shipments, setShipments] = useState(initialShipments);
  const [selectedId, setSelectedId] = useState(shipments[0]?.id);
  const [addingShipment, setAddingShipment] = useState(false);
  const selected = shipments.find((s) => s.id === selectedId) ?? shipments[0];

  function handleShipmentAdded(shipment: Shipment) {
    setShipments((prev) => [shipment, ...prev]);
    setSelectedId(shipment.id);
    setAddingShipment(false);
  }

  function handleShipmentUpdated(updated: Shipment) {
    setShipments((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }

  if (shipments.length === 0 && !addingShipment) {
    return (
      <div className="space-y-6">
        <PageStats
          stats={[
            { label: "Active Shipments", value: "0", icon: Package },
            { label: "WhatsApp Messages (24h)", value: "0", icon: MessageCircle },
            { label: "Open Exceptions", value: "0", icon: AlertTriangle, tone: "warning" },
            { label: "On-Time Deliveries", value: "—", icon: CheckCircle2, tone: "success" },
          ]}
        />
        {canEdit && (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
              <Package className="h-8 w-8 text-muted-foreground opacity-40" />
              <p className="text-sm text-muted-foreground">No active shipments yet.</p>
              <Button size="sm" onClick={() => setAddingShipment(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add Shipment
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageStats
        stats={[
          { label: "Active Shipments", value: `${shipments.length}`, icon: Package },
          {
            label: "WhatsApp Messages (24h)",
            value: `${stats.whatsappMessagesSent24h}`,
            icon: MessageCircle,
          },
          {
            label: "Open Exceptions",
            value: `${stats.exceptionAlertsOpen}`,
            icon: AlertTriangle,
            tone: "warning",
          },
          {
            label: "On-Time Deliveries",
            value: "94%",
            icon: CheckCircle2,
            tone: "success",
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Active Shipments</CardTitle>
              <CardDescription>Select to view milestone timeline</CardDescription>
            </div>
            {canEdit && !addingShipment && (
              <Button size="sm" onClick={() => setAddingShipment(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add Shipment
              </Button>
            )}
          </CardHeader>
          <CardContent className="max-h-[560px] space-y-2 overflow-y-auto p-3">
            {addingShipment && (
              <AddShipmentForm onSaved={handleShipmentAdded} onCancel={() => setAddingShipment(false)} />
            )}
            {shipments.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={cn(
                  "w-full rounded-lg border p-3 text-left transition-colors",
                  selectedId === s.id
                    ? "border-mod-tracking bg-mod-tracking-soft/50"
                    : "border-border hover:bg-muted/50"
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-foreground">{s.reference}</p>
                  {s.hasException && (
                    <Badge variant="warning" className="text-[10px]">
                      Exception
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{s.customer}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {s.origin} → {s.destination}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  ETA {formatDate(s.eta)}
                </p>
              </button>
            ))}
          </CardContent>
        </Card>

        {selected && (
          <>
            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>{selected.reference}</CardTitle>
                  <CardDescription>
                    {selected.customer} · {selected.containers}x {selected.containerType}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 p-5">
                <MilestoneTimeline milestones={selected.milestones} />
                <ShipmentUpdatePanel
                  key={selected.id}
                  shipment={selected}
                  canEdit={canEdit}
                  onUpdated={handleShipmentUpdated}
                />
              </CardContent>
            </Card>

            <div className="lg:col-span-1">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Customer sees
              </p>
              <WhatsAppPreview shipment={selected} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
