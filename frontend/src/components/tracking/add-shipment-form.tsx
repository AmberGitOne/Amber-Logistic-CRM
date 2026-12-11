"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Shipment } from "@/lib/types";

interface ShipmentFormInput {
  reference: string;
  customerName: string;
  customerPhone: string;
  origin: string;
  destination: string;
  containers: string;
  containerType: "FT20" | "FT40" | "FT40_HC";
  mode: "SEA" | "AIR" | "ROAD";
  eta: string;
  value: string;
}

const EMPTY_FORM: ShipmentFormInput = {
  reference: "",
  customerName: "",
  customerPhone: "",
  origin: "",
  destination: "",
  containers: "1",
  containerType: "FT40",
  mode: "SEA",
  eta: "",
  value: "",
};

function toPayload(form: ShipmentFormInput) {
  return {
    reference: form.reference.trim(),
    customerName: form.customerName.trim(),
    customerPhone: form.customerPhone.trim() || undefined,
    origin: form.origin.trim(),
    destination: form.destination.trim(),
    containers: Number(form.containers) || 1,
    containerType: form.containerType,
    mode: form.mode,
    eta: form.eta ? new Date(form.eta).toISOString() : undefined,
    value: Number(form.value) || 0,
  };
}

/**
 * "Add Shipment" form used to register a new active order for tracking.
 * Creates the full standard 7-step milestone timeline server-side (starting
 * at "Shipment booked"), so it immediately shows up alongside the rest of
 * the active shipments list ready for the executive to advance as it moves.
 */
export function AddShipmentForm({
  onSaved,
  onCancel,
}: {
  onSaved: (shipment: Shipment) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<ShipmentFormInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof ShipmentFormInput>(key: K, value: ShipmentFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(form)),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not save. Please try again.");
        return;
      }
      onSaved(data.shipment);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const canSubmit =
    form.reference.trim() &&
    form.customerName.trim() &&
    form.origin.trim() &&
    form.destination.trim() &&
    form.eta;

  return (
    <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Shipment Reference *">
          <Input
            placeholder="MUM-DXB-88301"
            value={form.reference}
            onChange={(e) => set("reference", e.target.value)}
          />
        </Field>
        <Field label="Customer Name *">
          <Input
            placeholder="Al Habtoor Trading LLC"
            value={form.customerName}
            onChange={(e) => set("customerName", e.target.value)}
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Origin *">
          <Input
            placeholder="Mumbai (Nhava Sheva)"
            value={form.origin}
            onChange={(e) => set("origin", e.target.value)}
          />
        </Field>
        <Field label="Destination *">
          <Input
            placeholder="Jebel Ali, Dubai"
            value={form.destination}
            onChange={(e) => set("destination", e.target.value)}
          />
        </Field>
      </div>

      <Field label="Customer WhatsApp Number (optional)">
        <Input
          placeholder="+919876543210"
          value={form.customerPhone}
          onChange={(e) => set("customerPhone", e.target.value)}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Containers">
          <Input
            type="number"
            min={1}
            value={form.containers}
            onChange={(e) => set("containers", e.target.value)}
          />
        </Field>
        <Field label="Container Type">
          <select
            value={form.containerType}
            onChange={(e) => set("containerType", e.target.value as ShipmentFormInput["containerType"])}
            className="flex h-9 w-full rounded-lg border border-border bg-card px-3 py-1 text-sm shadow-sm"
          >
            <option value="FT20">20ft</option>
            <option value="FT40">40ft</option>
            <option value="FT40_HC">40ft HC</option>
          </select>
        </Field>
        <Field label="Mode">
          <select
            value={form.mode}
            onChange={(e) => set("mode", e.target.value as ShipmentFormInput["mode"])}
            className="flex h-9 w-full rounded-lg border border-border bg-card px-3 py-1 text-sm shadow-sm"
          >
            <option value="SEA">Sea</option>
            <option value="AIR">Air</option>
            <option value="ROAD">Road</option>
          </select>
        </Field>
        <Field label="Shipment Value (₹, optional)">
          <Input
            type="number"
            placeholder="975000"
            value={form.value}
            onChange={(e) => set("value", e.target.value)}
          />
        </Field>
      </div>

      <Field label="Expected Delivery (ETA) *">
        <Input
          type="datetime-local"
          value={form.eta}
          onChange={(e) => set("eta", e.target.value)}
        />
      </Field>

      {error && <p className="text-xs text-danger">{error}</p>}

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button size="sm" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button size="sm" onClick={handleSubmit} disabled={saving || !canSubmit}>
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {saving ? "Registering…" : "Add Shipment"}
        </Button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}
