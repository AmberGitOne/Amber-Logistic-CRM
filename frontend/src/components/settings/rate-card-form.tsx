"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { RateCard, RateCardFormInput } from "@/lib/rate-card-types";

const EMPTY_FORM: RateCardFormInput = {
  origin: "",
  destination: "",
  mode: "SEA",
  containerType: "FT40",
  carrier: "",
  baseRate: "",
  fuelSurchargePercent: "10",
  portCharges: "0",
  marginPercent: "12",
  currency: "INR",
  minUnits: "",
  maxUnits: "",
  transitDays: "",
  notes: "",
  isActive: true,
};

function toFormInput(r: RateCard): RateCardFormInput {
  return {
    origin: r.origin,
    destination: r.destination,
    mode: r.mode,
    containerType: r.containerType ?? "",
    carrier: r.carrier ?? "",
    baseRate: String(r.baseRate),
    fuelSurchargePercent: String(r.fuelSurchargePercent),
    portCharges: String(r.portCharges),
    marginPercent: String(r.marginPercent),
    currency: r.currency,
    minUnits: r.minUnits != null ? String(r.minUnits) : "",
    maxUnits: r.maxUnits != null ? String(r.maxUnits) : "",
    transitDays: r.transitDays != null ? String(r.transitDays) : "",
    notes: r.notes ?? "",
    isActive: r.isActive,
  };
}

function toPayload(form: RateCardFormInput) {
  return {
    origin: form.origin.trim(),
    destination: form.destination.trim(),
    mode: form.mode,
    containerType: form.containerType || null,
    carrier: form.carrier.trim() || null,
    baseRate: Number(form.baseRate) || 0,
    fuelSurchargePercent: Number(form.fuelSurchargePercent) || 0,
    portCharges: Number(form.portCharges) || 0,
    marginPercent: Number(form.marginPercent) || 0,
    currency: form.currency.trim() || "INR",
    minUnits: form.minUnits ? Number(form.minUnits) : null,
    maxUnits: form.maxUnits ? Number(form.maxUnits) : null,
    transitDays: form.transitDays ? Number(form.transitDays) : null,
    notes: form.notes.trim() || null,
    isActive: form.isActive,
  };
}

export function RateCardForm({
  editing,
  onSaved,
  onCancel,
}: {
  editing: RateCard | null;
  onSaved: (rateCard: RateCard) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<RateCardFormInput>(editing ? toFormInput(editing) : EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof RateCardFormInput>(key: K, value: RateCardFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit() {
    setSaving(true);
    setError(null);
    try {
      const url = editing ? `/api/rate-cards/${editing.id}` : "/api/rate-cards";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(form)),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not save. Please try again.");
        return;
      }
      onSaved(data.rateCard as RateCard);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Origin *">
          <Input
            placeholder="Mumbai (Nhava Sheva) or ANY"
            value={form.origin}
            onChange={(e) => set("origin", e.target.value)}
          />
        </Field>
        <Field label="Destination *">
          <Input
            placeholder="Jebel Ali, Dubai or ANY"
            value={form.destination}
            onChange={(e) => set("destination", e.target.value)}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Mode">
          <select
            value={form.mode}
            onChange={(e) => set("mode", e.target.value as RateCardFormInput["mode"])}
            className="flex h-9 w-full rounded-lg border border-border bg-card px-3 py-1 text-sm shadow-sm"
          >
            <option value="SEA">Sea</option>
            <option value="AIR">Air</option>
            <option value="ROAD">Road</option>
          </select>
        </Field>
        <Field label="Container Type">
          <select
            value={form.containerType}
            onChange={(e) => set("containerType", e.target.value as RateCardFormInput["containerType"])}
            className="flex h-9 w-full rounded-lg border border-border bg-card px-3 py-1 text-sm shadow-sm"
          >
            <option value="">N/A</option>
            <option value="FT20">20ft</option>
            <option value="FT40">40ft</option>
            <option value="FT40_HC">40ft HC</option>
          </select>
        </Field>
        <Field label="Carrier (optional)">
          <Input placeholder="Maersk" value={form.carrier} onChange={(e) => set("carrier", e.target.value)} />
        </Field>
        <Field label="Currency">
          <Input value={form.currency} onChange={(e) => set("currency", e.target.value)} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Base Rate *">
          <Input
            type="number"
            placeholder="68000"
            value={form.baseRate}
            onChange={(e) => set("baseRate", e.target.value)}
          />
        </Field>
        <Field label="Fuel Surcharge %">
          <Input
            type="number"
            value={form.fuelSurchargePercent}
            onChange={(e) => set("fuelSurchargePercent", e.target.value)}
          />
        </Field>
        <Field label="Port Charges">
          <Input
            type="number"
            value={form.portCharges}
            onChange={(e) => set("portCharges", e.target.value)}
          />
        </Field>
        <Field label="Margin %">
          <Input
            type="number"
            value={form.marginPercent}
            onChange={(e) => set("marginPercent", e.target.value)}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Min Units (optional)">
          <Input type="number" value={form.minUnits} onChange={(e) => set("minUnits", e.target.value)} />
        </Field>
        <Field label="Max Units (optional)">
          <Input type="number" value={form.maxUnits} onChange={(e) => set("maxUnits", e.target.value)} />
        </Field>
        <Field label="Transit Days (optional)">
          <Input type="number" value={form.transitDays} onChange={(e) => set("transitDays", e.target.value)} />
        </Field>
        <Field label="Active">
          <select
            value={form.isActive ? "yes" : "no"}
            onChange={(e) => set("isActive", e.target.value === "yes")}
            className="flex h-9 w-full rounded-lg border border-border bg-card px-3 py-1 text-sm shadow-sm"
          >
            <option value="yes">Active</option>
            <option value="no">Inactive</option>
          </select>
        </Field>
      </div>

      <Field label="Notes (optional)">
        <Input placeholder="Peak season surcharge applies Nov-Jan" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
      </Field>

      {error && <p className="text-xs text-danger">{error}</p>}

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button size="sm" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button
          size="sm"
          onClick={handleSubmit}
          disabled={saving || !form.origin.trim() || !form.destination.trim() || !form.baseRate}
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {saving ? "Saving…" : editing ? "Save Changes" : "Add Rate"}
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
