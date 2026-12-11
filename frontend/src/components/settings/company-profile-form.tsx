"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { OrganizationSettings } from "@/lib/api/settings";

interface CompanyProfileFormProps {
  initialSettings: OrganizationSettings;
  /** Only ADMIN / DEVELOPER_ADMIN may save — others see a read-only form. */
  canEdit: boolean;
}

function toFormState(s: OrganizationSettings) {
  return {
    name: s.name,
    gstin: s.gstin ?? "",
    primaryPort: s.primaryPort ?? "",
    defaultMarginPercent: String(s.defaultMarginPercent ?? ""),
    detentionAlertHours: String(s.detentionAlertHours ?? ""),
    churnAlertThresholdPercent: String(s.churnAlertThresholdPercent ?? ""),
  };
}

export function CompanyProfileForm({ initialSettings, canEdit }: CompanyProfileFormProps) {
  const router = useRouter();

  const [form, setForm] = useState(() => toFormState(initialSettings));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (status !== "idle") setStatus("idle");
  }

  function handleCancel() {
    setForm(toFormState(initialSettings));
    setStatus("idle");
    setErrorMessage(null);
  }

  async function handleSave() {
    setStatus("saving");
    setErrorMessage(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          gstin: form.gstin || null,
          primaryPort: form.primaryPort || null,
          defaultMarginPercent: form.defaultMarginPercent,
          detentionAlertHours: form.detentionAlertHours,
          churnAlertThresholdPercent: form.churnAlertThresholdPercent,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setStatus("error");
        setErrorMessage(data.error ?? "Could not save changes. Please try again.");
        return;
      }

      setStatus("saved");
      router.refresh();
      setTimeout(() => setStatus((s) => (s === "saved" ? "idle" : s)), 3000);
    } catch {
      setStatus("error");
      setErrorMessage("Could not reach the server. Please try again.");
    }
  }

  const saving = status === "saving";

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div>
          <CardTitle>Company Profile</CardTitle>
          <CardDescription>Used across quotations, invoices and WhatsApp messages</CardDescription>
        </div>
        {!canEdit && (
          <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            Read-only (admin only)
          </span>
        )}
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Company Name</label>
          <Input
            value={form.name}
            disabled={!canEdit || saving}
            onChange={(e) => update("name", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">GSTIN</label>
          <Input
            value={form.gstin}
            disabled={!canEdit || saving}
            onChange={(e) => update("gstin", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Primary Port</label>
          <Input
            value={form.primaryPort}
            disabled={!canEdit || saving}
            onChange={(e) => update("primaryPort", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Default Margin %</label>
          <Input
            type="number"
            min={0}
            max={100}
            value={form.defaultMarginPercent}
            disabled={!canEdit || saving}
            onChange={(e) => update("defaultMarginPercent", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            Detention Alert (hours before free-time ends)
          </label>
          <Input
            type="number"
            min={1}
            max={168}
            value={form.detentionAlertHours}
            disabled={!canEdit || saving}
            onChange={(e) => update("detentionAlertHours", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            Churn Alert Threshold (%)
          </label>
          <Input
            type="number"
            min={1}
            max={100}
            value={form.churnAlertThresholdPercent}
            disabled={!canEdit || saving}
            onChange={(e) => update("churnAlertThresholdPercent", e.target.value)}
          />
        </div>

        {status === "error" && errorMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm text-danger sm:col-span-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {canEdit && (
          <div className="flex items-center justify-end gap-2 pt-2 sm:col-span-2">
            {status === "saved" && (
              <span className="mr-auto flex items-center gap-1.5 text-sm font-medium text-success">
                <CheckCircle2 className="h-4 w-4" />
                Saved
              </span>
            )}
            <Button variant="outline" onClick={handleCancel} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
