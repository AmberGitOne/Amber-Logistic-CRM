"use client";

import { useState, type ReactNode } from "react";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import type { IntegrationConfig, IntegrationType } from "@/lib/integration-types";

export interface FieldDef {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "password" | "number" | "select";
  options?: { value: string; label: string }[];
}

interface IntegrationCardProps {
  type: IntegrationType;
  icon: LucideIcon;
  title: string;
  description: string;
  fields: FieldDef[];
  integration: IntegrationConfig;
  canEdit: boolean;
  onUpdated: (updated: IntegrationConfig) => void;
  /** Shown above the fields, e.g. WhatsApp's Connect button. */
  header?: ReactNode;
  /** When set, the fields are tucked behind a toggle with this label. */
  fieldsToggleLabel?: string;
}

/**
 * One integration's card: a type-specific form (WhatsApp's phone number ID
 * + access token, Tally's API endpoint + key, etc.), a Save button, and an
 * Enable/Disable switch. Secret fields arrive masked ("••••••••") from the
 * server — re-saving without touching them leaves the real stored value
 * untouched (the backend ignores the mask placeholder on PATCH).
 */
export function IntegrationCard({
  type,
  icon: Icon,
  title,
  description,
  fields,
  integration,
  canEdit,
  onUpdated,
  header,
  fieldsToggleLabel,
}: IntegrationCardProps) {
  const [showFields, setShowFields] = useState(!fieldsToggleLabel);
  const [form, setForm] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const f of fields) {
      initial[f.key] = String(integration.config[f.key] ?? "");
    }
    return initial;
  });
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);

  function update(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (status !== "idle") setStatus("idle");
  }

  async function patch(body: { enabled?: boolean; config?: Record<string, unknown> }) {
    const res = await fetch(`/api/integrations/${type}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error ?? "Could not save. Please try again.");
    }
    onUpdated(data.integration as IntegrationConfig);
    return data.integration as IntegrationConfig;
  }

  async function handleSave() {
    setStatus("saving");
    setErrorMessage(null);
    try {
      await patch({ config: form });
      setStatus("saved");
      setTimeout(() => setStatus((s) => (s === "saved" ? "idle" : s)), 2500);
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Could not save.");
    }
  }

  async function handleToggle(next: boolean) {
    setToggling(true);
    setErrorMessage(null);
    try {
      await patch({ enabled: next, config: form });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not update.");
    } finally {
      setToggling(false);
    }
  }

  const saving = status === "saving";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent">
            <Icon className="h-4 w-4 text-primary" />
          </div>
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={integration.enabled ? "success" : "outline"}>
            {integration.enabled ? "Enabled" : "Disabled"}
          </Badge>
          <Switch
            checked={integration.enabled}
            onCheckedChange={handleToggle}
            disabled={!canEdit || toggling}
          />
        </div>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        {header}

        {fieldsToggleLabel && (
          <button
            type="button"
            onClick={() => setShowFields((v) => !v)}
            aria-expanded={showFields}
            className="w-fit text-left text-xs font-medium text-primary hover:underline sm:col-span-2"
          >
            {showFields ? "Hide manual setup" : fieldsToggleLabel}
          </button>
        )}

        {showFields && fields.map((f) => (
          <div key={f.key} className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">{f.label}</label>
            {f.type === "select" ? (
              <select
                value={form[f.key]}
                disabled={!canEdit || saving}
                onChange={(e) => update(f.key, e.target.value)}
                className="flex h-9 w-full rounded-lg border border-border bg-card px-3 py-1 text-sm shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="">Select…</option>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                type={f.type === "password" ? "password" : f.type === "number" ? "number" : "text"}
                placeholder={f.placeholder}
                value={form[f.key]}
                disabled={!canEdit || saving}
                onChange={(e) => update(f.key, e.target.value)}
              />
            )}
          </div>
        ))}

        {showFields && integration.webhookUrl && (
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-muted-foreground">
              Webhook Callback URL (paste into your Meta app, subscribe to &quot;messages&quot;)
            </label>
            <Input readOnly value={integration.webhookUrl} onFocus={(e) => e.target.select()} />
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm text-danger sm:col-span-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {canEdit && showFields && (
          <div className="flex items-center justify-end gap-2 pt-1 sm:col-span-2">
            {status === "saved" && (
              <span className="mr-auto flex items-center gap-1.5 text-sm font-medium text-success">
                <CheckCircle2 className="h-4 w-4" />
                Saved
              </span>
            )}
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save Configuration"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
