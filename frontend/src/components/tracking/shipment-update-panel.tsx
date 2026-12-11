"use client";

import { useState } from "react";
import { Loader2, Send, Pencil, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";
import type { Shipment, ShipmentMilestone } from "@/lib/types";

const MILESTONE_OPTIONS: { value: ShipmentMilestone; label: string }[] = [
  { value: "booked", label: "Shipment booked" },
  { value: "picked_up", label: "Container picked up from warehouse" },
  { value: "customs_cleared", label: "Customs clearance completed" },
  { value: "vessel_departed", label: "Vessel departed origin port" },
  { value: "in_transit", label: "In transit" },
  { value: "arrived_port", label: "Arrived at destination port" },
  { value: "delivered", label: "Goods delivered to consignee" },
];

const MILESTONE_TO_BACKEND: Record<ShipmentMilestone, string> = {
  booked: "BOOKED",
  picked_up: "PICKED_UP",
  customs_cleared: "CUSTOMS_CLEARED",
  vessel_departed: "VESSEL_DEPARTED",
  in_transit: "IN_TRANSIT",
  arrived_port: "ARRIVED_PORT",
  delivered: "DELIVERED",
};

/**
 * Lets the ops executive (1) advance the shipment's real-world status —
 * updating the whole milestone timeline up to that point — and optionally
 * flag an exception/delay at the same time, (2) fix the customer's
 * WhatsApp number on file, and (3) send that status as a WhatsApp update
 * to the customer with one click.
 */
export function ShipmentUpdatePanel({
  shipment,
  canEdit,
  onUpdated,
}: {
  shipment: Shipment;
  canEdit: boolean;
  onUpdated: (shipment: Shipment) => void;
}) {
  const [milestone, setMilestone] = useState<ShipmentMilestone>(shipment.currentMilestone);
  const [exceptionNote, setExceptionNote] = useState(shipment.exceptionNote ?? "");
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const [editingPhone, setEditingPhone] = useState(false);
  const [phone, setPhone] = useState(shipment.customerPhone ?? "");
  const [savingPhone, setSavingPhone] = useState(false);

  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendOk, setSendOk] = useState(false);

  if (!canEdit) return null;

  async function handleUpdateStatus() {
    setUpdating(true);
    setUpdateError(null);
    try {
      const res = await fetch(`/api/tracking/${shipment.id}/milestone`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          milestone: MILESTONE_TO_BACKEND[milestone],
          exceptionNote: exceptionNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUpdateError(data.error ?? "Could not update status. Please try again.");
        return;
      }
      onUpdated(data.shipment);
    } catch {
      setUpdateError("Could not reach the server. Please try again.");
    } finally {
      setUpdating(false);
    }
  }

  async function handleSavePhone() {
    setSavingPhone(true);
    try {
      const res = await fetch(`/api/tracking/${shipment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerPhone: phone.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onUpdated(data.shipment);
        setEditingPhone(false);
      }
    } finally {
      setSavingPhone(false);
    }
  }

  async function handleSendWhatsapp() {
    setSending(true);
    setSendError(null);
    setSendOk(false);
    try {
      const res = await fetch(`/api/tracking/${shipment.id}/notify-whatsapp`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSendError(data.error ?? "Could not send the WhatsApp update. Please try again.");
        return;
      }
      onUpdated(data.shipment);
      setSendOk(true);
    } catch {
      setSendError("Could not reach the server. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-4">
      <div>
        <p className="mb-2 text-xs font-semibold text-foreground">Update shipment status</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select
            value={milestone}
            onChange={(e) => setMilestone(e.target.value as ShipmentMilestone)}
            className="flex h-9 w-full rounded-lg border border-border bg-card px-3 py-1 text-sm shadow-sm"
          >
            {MILESTONE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <Input
            placeholder="Exception note (optional, e.g. customs delay)"
            value={exceptionNote}
            onChange={(e) => setExceptionNote(e.target.value)}
          />
        </div>
        {updateError && <p className="mt-1.5 text-xs text-danger">{updateError}</p>}
        <Button size="sm" className="mt-2" onClick={handleUpdateStatus} disabled={updating}>
          {updating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {updating ? "Updating…" : "Update Status"}
        </Button>
      </div>

      <div className="border-t border-border pt-3">
        <p className="mb-2 text-xs font-semibold text-foreground">Customer WhatsApp number</p>
        {editingPhone ? (
          <div className="flex items-center gap-2">
            <Input
              placeholder="+919876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-8"
            />
            <Button size="icon" variant="ghost" onClick={handleSavePhone} disabled={savingPhone}>
              {savingPhone ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <p className="text-sm text-foreground">
              {shipment.customerPhone || <span className="text-muted-foreground">Not added</span>}
            </p>
            <Button size="icon" variant="ghost" onClick={() => setEditingPhone(true)}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      <div className="border-t border-border pt-3">
        <Button
          size="sm"
          variant="success"
          onClick={handleSendWhatsapp}
          disabled={sending || !shipment.customerPhone}
          className="w-full"
        >
          {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          {sending ? "Sending…" : "Send WhatsApp Update to Customer"}
        </Button>
        {!shipment.customerPhone && (
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Add the customer&apos;s WhatsApp number above to enable this.
          </p>
        )}
        {sendError && <p className="mt-1.5 text-xs text-danger">{sendError}</p>}
        {sendOk && <p className="mt-1.5 text-xs text-success">✓ Update sent to customer</p>}
        {shipment.lastWhatsappSentAt && (
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Last sent: {formatDateTime(shipment.lastWhatsappSentAt)}
          </p>
        )}
      </div>
    </div>
  );
}
