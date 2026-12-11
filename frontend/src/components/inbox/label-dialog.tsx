"use client";

import { useState } from "react";
import { X, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GMAIL_LABEL_COLORS, type GmailLabel } from "@/lib/gmail-types";

/**
 * Create/edit modal for a custom Gmail label — mirrors real Gmail's
 * "Create new label" / "Edit label" dialog: a name field and a palette
 * of Gmail's fixed label colors (the Gmail API only accepts these exact
 * hex pairs, so we don't offer a free-form color picker).
 */
export function LabelDialog({
  label,
  onClose,
  onSaved,
}: {
  /** Pass an existing label to edit it; omit to create a new one. */
  label?: GmailLabel;
  onClose: () => void;
  onSaved: (label: GmailLabel) => void;
}) {
  const [name, setName] = useState(label?.name ?? "");
  const [color, setColor] = useState(label?.color ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = Boolean(label);

  async function handleSave() {
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(isEditing ? `/api/gmail/labels/${label!.id}` : "/api/gmail/labels", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          backgroundColor: color?.backgroundColor,
          textColor: color?.textColor,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not save this label.");
        return;
      }
      onSaved(data.label as GmailLabel);
      onClose();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-semibold text-foreground">
            {isEditing ? "Edit label" : "New label"}
          </p>
          <button onClick={onClose} className="rounded-md p-1 hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Label name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Hot Leads, VIP Customers…"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Color</label>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setColor(null)}
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full border-2 border-dashed border-border text-[10px] text-muted-foreground",
                  !color && "ring-2 ring-primary ring-offset-1"
                )}
                title="No color"
              >
                ×
              </button>
              {GMAIL_LABEL_COLORS.map((c) => (
                <button
                  key={c.backgroundColor}
                  onClick={() => setColor(c)}
                  className={cn(
                    "h-7 w-7 rounded-full",
                    color?.backgroundColor === c.backgroundColor && "ring-2 ring-primary ring-offset-1"
                  )}
                  style={{ backgroundColor: c.backgroundColor }}
                  title={c.backgroundColor}
                />
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-danger">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || !name.trim()}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : isEditing ? "Save" : "Create"}
          </Button>
        </div>
      </div>
    </div>
  );
}
