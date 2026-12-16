"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { X, Loader2, Pencil } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatDate, formatNumber } from "@/lib/utils";
import {
  LEAD_CONTAINER_LABELS,
  LEAD_MODE_LABELS,
  LEAD_SOURCE_LABELS,
  LEAD_STATUS_LABELS,
  type Lead,
} from "@/lib/lead-types";

const FIELD_CLASS =
  "w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block space-y-1.5 text-xs font-medium text-muted-foreground";

const OVERLAY_CLASS = "fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4";
const PANEL_CLASS =
  "flex max-h-full w-full max-w-2xl flex-col rounded-xl border border-border bg-card shadow-xl";

/** Modal for a lead: read-only details (with an Edit button), or the create/edit form. */
export function LeadDialog({
  lead,
  startInView = false,
  onClose,
  onSaved,
}: {
  /** Pass an existing lead to view/edit it; omit to create a new one. */
  lead?: Lead;
  /** Open on the read-only details instead of the form. */
  startInView?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [viewing, setViewing] = useState(startInView);

  if (lead && viewing) {
    return <LeadDetails lead={lead} onEdit={() => setViewing(false)} onClose={onClose} />;
  }
  return <LeadForm lead={lead} onClose={onClose} onSaved={onSaved} />;
}

function DialogHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between border-b border-border px-4 py-3">
      <p id="lead-dialog-title" className="text-sm font-semibold text-foreground">
        {title}
      </p>
      <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-muted">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function Detail({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? "space-y-1 sm:col-span-2" : "space-y-1"}>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="whitespace-pre-wrap break-words text-sm text-foreground">{children || "-"}</dd>
    </div>
  );
}

function LeadDetails({
  lead,
  onEdit,
  onClose,
}: {
  lead: Lead;
  onEdit: () => void;
  onClose: () => void;
}) {
  return (
    <div className={OVERLAY_CLASS} role="dialog" aria-modal="true" aria-labelledby="lead-dialog-title">
      <div className={PANEL_CLASS}>
        <DialogHeader title="Lead details" onClose={onClose} />

        <dl className="grid gap-4 overflow-y-auto p-4 sm:grid-cols-2">
          <Detail label="Name">{lead.name}</Detail>
          <Detail label="Company">{lead.company}</Detail>
          <Detail label="Email">
            {lead.email && (
              <a href={`mailto:${lead.email}`} className="text-primary hover:underline">
                {lead.email}
              </a>
            )}
          </Detail>
          <Detail label="Phone">
            {lead.phone && (
              <span className="flex flex-wrap gap-x-3">
                <a href={`tel:${lead.phone}`} className="text-primary hover:underline">
                  {lead.phone}
                </a>
                <a
                  href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline"
                >
                  Open in WhatsApp
                </a>
              </span>
            )}
          </Detail>
          <Detail label="Status">{LEAD_STATUS_LABELS[lead.status]}</Detail>
          <Detail label="Expected value">{lead.value !== null && formatNumber(lead.value)}</Detail>
          <Detail label="Origin">{lead.origin}</Detail>
          <Detail label="Destination">{lead.destination}</Detail>
          <Detail label="Mode">{lead.mode && LEAD_MODE_LABELS[lead.mode]}</Detail>
          <Detail label="Target shipment date">
            {lead.targetShipmentDate && formatDate(lead.targetShipmentDate)}
          </Detail>
          <Detail label="Containers">{lead.containers}</Detail>
          <Detail label="Container type">
            {lead.containerType && LEAD_CONTAINER_LABELS[lead.containerType]}
          </Detail>
          <Detail label="Cargo">{lead.cargo}</Detail>
          <Detail label="Incoterms">{lead.incoterms}</Detail>
          <Detail label="Source">{LEAD_SOURCE_LABELS[lead.source]}</Detail>
          <Detail label="Added on">{formatDate(lead.createdAt)}</Detail>
          {lead.emailThread && (
            <Detail label="Email subject" wide>
              {lead.emailThread.subject}
            </Detail>
          )}
          {lead.quotation && (
            <Detail label="Quotation" wide>
              {lead.quotation.enquiryRef}
            </Detail>
          )}
          <Detail label="Notes" wide>
            {lead.notes}
          </Detail>
        </dl>

        <div className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button type="button" onClick={onEdit}>
            <Pencil /> Edit
          </Button>
        </div>
      </div>
    </div>
  );
}

function LeadForm({
  lead,
  onClose,
  onSaved,
}: {
  lead?: Lead;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Blank fields are sent as null so that clearing one on edit is saved.
    const body = Object.fromEntries(
      [...new FormData(e.currentTarget)].map(([key, value]) => [key, String(value).trim() || null])
    );

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(lead ? `/api/leads/${lead.id}` : "/api/leads", {
        method: lead ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not save this lead.");
        return;
      }
      onSaved();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={OVERLAY_CLASS} role="dialog" aria-modal="true" aria-labelledby="lead-dialog-title">
      <form onSubmit={handleSubmit} className={PANEL_CLASS}>
        <DialogHeader title={lead ? "Edit lead" : "New lead"} onClose={onClose} />

        <div className="grid gap-3 overflow-y-auto p-4 sm:grid-cols-2">
          <label className={LABEL_CLASS}>
            <span>Name *</span>
            <Input name="name" defaultValue={lead?.name} required maxLength={160} autoFocus />
          </label>
          <label className={LABEL_CLASS}>
            <span>Company</span>
            <Input name="company" defaultValue={lead?.company ?? ""} maxLength={160} />
          </label>
          <label className={LABEL_CLASS}>
            <span>Email (optional)</span>
            <Input name="email" type="email" defaultValue={lead?.email ?? ""} maxLength={160} />
          </label>
          <label className={LABEL_CLASS}>
            <span>Phone number (optional)</span>
            <Input name="phone" type="tel" defaultValue={lead?.phone ?? ""} maxLength={60} />
          </label>
          <label className={LABEL_CLASS}>
            <span>Status</span>
            <select name="status" defaultValue={lead?.status ?? "NEW"} className={`${FIELD_CLASS} h-9`}>
              {Object.entries(LEAD_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL_CLASS}>
            <span>Expected value</span>
            <Input name="value" type="number" min={0} max={2147483647} step={1} defaultValue={lead?.value ?? ""} />
          </label>
          <label className={LABEL_CLASS}>
            <span>Origin</span>
            <Input name="origin" defaultValue={lead?.origin ?? ""} maxLength={120} />
          </label>
          <label className={LABEL_CLASS}>
            <span>Destination</span>
            <Input name="destination" defaultValue={lead?.destination ?? ""} maxLength={120} />
          </label>
          <label className={LABEL_CLASS}>
            <span>Mode</span>
            <select name="mode" defaultValue={lead?.mode ?? ""} className={`${FIELD_CLASS} h-9`}>
              <option value="">Not specified</option>
              {Object.entries(LEAD_MODE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL_CLASS}>
            <span>Target shipment date</span>
            <Input name="targetShipmentDate" type="date" defaultValue={lead?.targetShipmentDate?.slice(0, 10) ?? ""} />
          </label>
          <label className={LABEL_CLASS}>
            <span>Containers</span>
            <Input name="containers" type="number" min={1} max={999} step={1} defaultValue={lead?.containers ?? ""} />
          </label>
          <label className={LABEL_CLASS}>
            <span>Container type</span>
            <select name="containerType" defaultValue={lead?.containerType ?? ""} className={`${FIELD_CLASS} h-9`}>
              <option value="">Not specified</option>
              {Object.entries(LEAD_CONTAINER_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL_CLASS}>
            <span>Cargo</span>
            <Input name="cargo" defaultValue={lead?.cargo ?? ""} maxLength={200} />
          </label>
          <label className={LABEL_CLASS}>
            <span>Incoterms</span>
            <Input name="incoterms" defaultValue={lead?.incoterms ?? ""} maxLength={60} placeholder="e.g. FOB, CIF" />
          </label>
          <label className={`${LABEL_CLASS} sm:col-span-2`}>
            <span>Notes</span>
            <textarea name="notes" rows={3} defaultValue={lead?.notes ?? ""} maxLength={2000} className={`${FIELD_CLASS} py-2`} />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">
          {error && (
            <p role="alert" className="mr-auto text-xs text-danger">
              {error}
            </p>
          )}
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : lead ? "Save" : "Create"}
          </Button>
        </div>
      </form>
    </div>
  );
}
