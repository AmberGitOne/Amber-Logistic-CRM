"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import { mapContainerType } from "@/lib/api/mappers";
import type { QuotationEnquiry } from "@/lib/types";

type BackendContainerType = "FT20" | "FT40" | "FT40_HC";

interface EditForm {
  origin: string;
  destination: string;
  containers: string;
  containerType: BackendContainerType;
  cargo: string;
  baseRate: string;
  fuelSurcharge: string;
  portCharges: string;
  margin: string;
}

const CONTAINER_TO_BACKEND: Record<QuotationEnquiry["containerType"], BackendContainerType> = {
  "20ft": "FT20",
  "40ft": "FT40",
  "40ft HC": "FT40_HC",
};

/** The subset of the backend quotation row this form needs back after saving. */
interface SavedQuotationRow {
  origin: string;
  destination: string;
  containers: number;
  containerType: string;
  cargo: string;
  baseRate: number;
  fuelSurcharge: number;
  portCharges: number;
  margin: number;
  totalQuote: number;
}

/**
 * Inline editor for an AI-drafted quotation. Pre-fills from the current
 * quote and shows a live total recalculated from the four price components,
 * so staff see exactly what the customer will be quoted before saving.
 */
export function EditQuotationForm({
  quotation,
  onSaved,
  onCancel,
}: {
  quotation: QuotationEnquiry;
  onSaved: (updated: Partial<QuotationEnquiry>) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<EditForm>({
    origin: quotation.origin,
    destination: quotation.destination,
    containers: String(quotation.containers),
    containerType: CONTAINER_TO_BACKEND[quotation.containerType],
    cargo: quotation.cargo,
    baseRate: String(quotation.baseRate),
    fuelSurcharge: String(quotation.fuelSurcharge),
    portCharges: String(quotation.portCharges),
    margin: String(quotation.margin),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof EditForm>(key: K, value: EditForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const liveTotal =
    (Number(form.baseRate) || 0) +
    (Number(form.fuelSurcharge) || 0) +
    (Number(form.portCharges) || 0) +
    (Number(form.margin) || 0);

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${quotation.dbId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: form.origin.trim(),
          destination: form.destination.trim(),
          containers: Number(form.containers) || 1,
          containerType: form.containerType,
          cargo: form.cargo.trim(),
          baseRate: Number(form.baseRate) || 0,
          fuelSurcharge: Number(form.fuelSurcharge) || 0,
          portCharges: Number(form.portCharges) || 0,
          margin: Number(form.margin) || 0,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not save. Please try again.");
        return;
      }
      const row = data.quotation as SavedQuotationRow;
      onSaved({
        origin: row.origin,
        destination: row.destination,
        containers: row.containers,
        containerType: mapContainerType(row.containerType),
        cargo: row.cargo,
        baseRate: row.baseRate,
        fuelSurcharge: row.fuelSurcharge,
        portCharges: row.portCharges,
        margin: row.margin,
        totalQuote: row.totalQuote,
      });
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-4 space-y-4 rounded-lg border border-border bg-muted/30 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Origin">
          <Input value={form.origin} onChange={(e) => set("origin", e.target.value)} />
        </Field>
        <Field label="Destination">
          <Input value={form.destination} onChange={(e) => set("destination", e.target.value)} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
            onChange={(e) => set("containerType", e.target.value as BackendContainerType)}
            className="flex h-9 w-full rounded-lg border border-border bg-card px-3 py-1 text-sm shadow-sm"
          >
            <option value="FT20">20ft</option>
            <option value="FT40">40ft</option>
            <option value="FT40_HC">40ft HC</option>
          </select>
        </Field>
        <Field label="Cargo">
          <Input value={form.cargo} onChange={(e) => set("cargo", e.target.value)} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Base rate (₹)">
          <Input type="number" value={form.baseRate} onChange={(e) => set("baseRate", e.target.value)} />
        </Field>
        <Field label="Fuel surcharge (₹)">
          <Input
            type="number"
            value={form.fuelSurcharge}
            onChange={(e) => set("fuelSurcharge", e.target.value)}
          />
        </Field>
        <Field label="Port charges (₹)">
          <Input type="number" value={form.portCharges} onChange={(e) => set("portCharges", e.target.value)} />
        </Field>
        <Field label="Margin (₹)">
          <Input type="number" value={form.margin} onChange={(e) => set("margin", e.target.value)} />
        </Field>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-foreground">New total: {formatINR(liveTotal)}</p>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {saving ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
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
