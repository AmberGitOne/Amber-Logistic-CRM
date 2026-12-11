"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Loader2, CheckCircle2, AlertCircle, Upload, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { QuotationTemplate } from "@/lib/quotation-settings-types";

const MAX_LOGO_BYTES = 500 * 1024;
const MAX_SIGNATURE_BYTES = 300 * 1024;

/** Text-field state: numbers are kept as strings so the inputs stay controlled while typing. */
interface FormState {
  logoDataUrl: string | null;
  signatureDataUrl: string | null;
  tagline: string;
  addressLines: string;
  phone: string;
  email: string;
  website: string;
  quotePrefix: string;
  validityDays: string;
  gstPercent: string;
  taxLabel: string;
  signatoryName: string;
  signatoryTitle: string;
  accentColor: string;
  bankDetails: string;
  termsText: string;
  notesText: string;
  footerText: string;
}

function toForm(t: QuotationTemplate): FormState {
  return {
    logoDataUrl: t.logoDataUrl,
    signatureDataUrl: t.signatureDataUrl,
    tagline: t.tagline ?? "",
    addressLines: t.addressLines ?? "",
    phone: t.phone ?? "",
    email: t.email ?? "",
    website: t.website ?? "",
    quotePrefix: t.quotePrefix,
    validityDays: String(t.validityDays),
    gstPercent: String(t.gstPercent),
    taxLabel: t.taxLabel,
    signatoryName: t.signatoryName ?? "",
    signatoryTitle: t.signatoryTitle ?? "",
    accentColor: t.accentColor,
    bankDetails: t.bankDetails ?? "",
    termsText: t.termsText ?? "",
    notesText: t.notesText ?? "",
    footerText: t.footerText ?? "",
  };
}

/** Empty strings become null so cleared fields are removed from the template. */
function toPayload(f: FormState) {
  const nul = (s: string) => (s.trim() ? s.trim() : null);
  return {
    logoDataUrl: f.logoDataUrl,
    signatureDataUrl: f.signatureDataUrl,
    tagline: nul(f.tagline),
    addressLines: nul(f.addressLines),
    phone: nul(f.phone),
    email: nul(f.email),
    website: nul(f.website),
    quotePrefix: f.quotePrefix.trim() || "Q",
    validityDays: Number(f.validityDays) || 15,
    gstPercent: Number(f.gstPercent) || 0,
    taxLabel: f.taxLabel.trim() || "GST",
    signatoryName: nul(f.signatoryName),
    signatoryTitle: nul(f.signatoryTitle),
    accentColor: f.accentColor,
    bankDetails: nul(f.bankDetails),
    termsText: nul(f.termsText),
    notesText: nul(f.notesText),
    footerText: nul(f.footerText),
  };
}

/**
 * Settings → Quotation Settings → Template. Every field here feeds the
 * quotation PDF: logo, identity, contact details, numbering, validity, tax,
 * signatory, accent colour and the bank/terms/notes blocks.
 */
export function QuotationSettingsForm({
  initial,
  canEdit,
}: {
  initial: QuotationTemplate;
  canEdit: boolean;
}) {
  const [form, setForm] = useState<FormState>(() => toForm(initial));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [signatureError, setSignatureError] = useState<string | null>(null);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    if (status !== "idle") setStatus("idle");
  }

  /** Shared picker for the logo and the signature: validates type and size, then stores a data URL. */
  function pickImage(
    file: File | undefined,
    maxBytes: number,
    maxLabel: string,
    key: "logoDataUrl" | "signatureDataUrl",
    setError: (msg: string | null) => void
  ) {
    setError(null);
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type)) {
      setError("Please choose a PNG or JPEG image.");
      return;
    }
    if (file.size > maxBytes) {
      setError(`Image must be under ${maxLabel}.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set(key, String(reader.result));
    reader.readAsDataURL(file);
  }

  function onLogoPicked(file: File | undefined) {
    pickImage(file, MAX_LOGO_BYTES, "500 KB", "logoDataUrl", setLogoError);
  }

  function onSignaturePicked(file: File | undefined) {
    pickImage(file, MAX_SIGNATURE_BYTES, "300 KB", "signatureDataUrl", setSignatureError);
  }

  async function handleSave() {
    setStatus("saving");
    setErrorMessage(null);
    try {
      const res = await fetch("/api/quotation-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(form)),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus("error");
        setErrorMessage(data.error ?? "Could not save. Please try again.");
        return;
      }
      setStatus("saved");
      setTimeout(() => setStatus((s) => (s === "saved" ? "idle" : s)), 3000);
    } catch {
      setStatus("error");
      setErrorMessage("Could not reach the server. Please try again.");
    }
  }

  const saving = status === "saving";
  const disabled = !canEdit || saving;

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div>
          <CardTitle>Quotation Template</CardTitle>
          <CardDescription>Controls the layout and text of every quotation PDF you send</CardDescription>
        </div>
        {!canEdit && (
          <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            Read-only (admin only)
          </span>
        )}
      </CardHeader>
      <CardContent className="space-y-6 p-5">
        <Section title="Branding">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
              {form.logoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.logoDataUrl} alt="Company logo" className="h-full w-full object-contain" />
              ) : (
                <span className="text-[10px] text-muted-foreground">No logo</span>
              )}
            </div>
            <div className="space-y-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-muted">
                <Upload className="h-3.5 w-3.5" />
                Upload logo
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  disabled={disabled}
                  onChange={(e) => onLogoPicked(e.target.files?.[0])}
                />
              </label>
              {form.logoDataUrl && !disabled && (
                <Button size="sm" variant="ghost" onClick={() => set("logoDataUrl", null)}>
                  <X className="h-3.5 w-3.5" />
                  Remove
                </Button>
              )}
              {logoError && <p className="text-xs text-danger">{logoError}</p>}
              <p className="text-[11px] text-muted-foreground">PNG or JPEG, up to 500 KB.</p>
            </div>
          </div>
        </Section>
        <Section title="Company contact">
          <Field label="Tagline (shown under company name)">
            <Input value={form.tagline} disabled={disabled} onChange={(e) => set("tagline", e.target.value)} />
          </Field>
          <Field label="Address (one line per row)">
            <textarea rows={3} value={form.addressLines} disabled={disabled} onChange={(e) => set("addressLines", e.target.value)} className={textareaClass} />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Phone">
              <Input value={form.phone} disabled={disabled} onChange={(e) => set("phone", e.target.value)} />
            </Field>
            <Field label="Email">
              <Input value={form.email} disabled={disabled} onChange={(e) => set("email", e.target.value)} />
            </Field>
            <Field label="Website">
              <Input value={form.website} disabled={disabled} onChange={(e) => set("website", e.target.value)} />
            </Field>
          </div>
        </Section>

        <Section title="Numbering, validity & tax">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Quote prefix">
              <Input value={form.quotePrefix} disabled={disabled} onChange={(e) => set("quotePrefix", e.target.value)} />
            </Field>
            <Field label="Validity (days)">
              <Input type="number" min={1} value={form.validityDays} disabled={disabled} onChange={(e) => set("validityDays", e.target.value)} />
            </Field>
            <Field label="Tax rate (%)">
              <Input type="number" min={0} max={100} value={form.gstPercent} disabled={disabled} onChange={(e) => set("gstPercent", e.target.value)} />
            </Field>
            <Field label="Tax label">
              <Input value={form.taxLabel} disabled={disabled} onChange={(e) => set("taxLabel", e.target.value)} />
            </Field>
          </div>
          <p className="text-[11px] text-muted-foreground">Set the tax rate to 0 to hide the tax line on quotations.</p>
        </Section>

        <Section title="Signatory & accent">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex h-16 w-44 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
              {form.signatureDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.signatureDataUrl} alt="Signature" className="h-full w-full object-contain" />
              ) : (
                <span className="text-[10px] text-muted-foreground">No signature</span>
              )}
            </div>
            <div className="space-y-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-muted">
                <Upload className="h-3.5 w-3.5" />
                Upload signature
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  disabled={disabled}
                  onChange={(e) => onSignaturePicked(e.target.files?.[0])}
                />
              </label>
              {form.signatureDataUrl && !disabled && (
                <Button size="sm" variant="ghost" onClick={() => set("signatureDataUrl", null)}>
                  <X className="h-3.5 w-3.5" />
                  Remove
                </Button>
              )}
              {signatureError && <p className="text-xs text-danger">{signatureError}</p>}
              <p className="text-[11px] text-muted-foreground">PNG or JPEG on a plain background, up to 300 KB.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Signatory name">
              <Input value={form.signatoryName} disabled={disabled} onChange={(e) => set("signatoryName", e.target.value)} />
            </Field>
            <Field label="Signatory title">
              <Input value={form.signatoryTitle} disabled={disabled} onChange={(e) => set("signatoryTitle", e.target.value)} />
            </Field>
            <Field label="Accent colour">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.accentColor}
                  disabled={disabled}
                  onChange={(e) => set("accentColor", e.target.value.toUpperCase())}
                  className="h-9 w-12 cursor-pointer rounded border border-border bg-card p-1"
                />
                <Input value={form.accentColor} disabled={disabled} onChange={(e) => set("accentColor", e.target.value)} />
              </div>
            </Field>
          </div>
        </Section>

        <Section title="Bank, notes & terms">
          <Field label="Bank details for payment">
            <textarea rows={3} value={form.bankDetails} disabled={disabled} onChange={(e) => set("bankDetails", e.target.value)} className={textareaClass} />
          </Field>
          <Field label="Notes">
            <textarea rows={2} value={form.notesText} disabled={disabled} onChange={(e) => set("notesText", e.target.value)} className={textareaClass} />
          </Field>
          <Field label="Terms & conditions">
            <textarea rows={4} value={form.termsText} disabled={disabled} onChange={(e) => set("termsText", e.target.value)} className={textareaClass} />
          </Field>
          <Field label="Footer line">
            <Input value={form.footerText} disabled={disabled} onChange={(e) => set("footerText", e.target.value)} />
          </Field>
        </Section>

        {status === "error" && errorMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {canEdit && (
          <div className="flex items-center justify-end gap-2 pt-2">
            {status === "saved" && (
              <span className="mr-auto flex items-center gap-1.5 text-sm font-medium text-success">
                <CheckCircle2 className="h-4 w-4" />
                Saved
              </span>
            )}
            <Button onClick={handleSave} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save Template"
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const textareaClass =
  "flex w-full rounded-lg border border-border bg-card px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground disabled:opacity-50";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="border-b border-border pb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      {children}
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

// PART2_PLACEHOLDER
