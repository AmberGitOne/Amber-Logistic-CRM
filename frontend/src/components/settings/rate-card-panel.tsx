"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, Loader2, Ship } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RateCardForm } from "@/components/settings/rate-card-form";
import type { RateCard } from "@/lib/rate-card-types";
import { formatINR } from "@/lib/utils";

const MODE_LABELS: Record<RateCard["mode"], string> = { SEA: "Sea", AIR: "Air", ROAD: "Road" };
const CONTAINER_LABELS: Record<string, string> = { FT20: "20ft", FT40: "40ft", FT40_HC: "40ft HC" };

export function RateCardPanel({
  initialRateCards,
  canEdit,
}: {
  initialRateCards: RateCard[];
  canEdit: boolean;
}) {
  const [rateCards, setRateCards] = useState(initialRateCards);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RateCard | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function handleSaved(saved: RateCard) {
    setRateCards((prev) => {
      const exists = prev.some((r) => r.id === saved.id);
      return exists ? prev.map((r) => (r.id === saved.id ? saved : r)) : [saved, ...prev];
    });
    setFormOpen(false);
    setEditing(null);
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this rate card row? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/rate-cards/${id}`, { method: "DELETE" });
      if (res.ok) setRateCards((prev) => prev.filter((r) => r.id !== id));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Rate Card</CardTitle>
          <CardDescription>
            Base pricing per lane — used by the AI email-to-quote pipeline to auto-price incoming quotation
            requests, and as a reference for manual quotes.
          </CardDescription>
        </div>
        {canEdit && !formOpen && (
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Rate
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4 p-5">
        {formOpen && (
          <RateCardForm
            editing={editing}
            onSaved={handleSaved}
            onCancel={() => {
              setFormOpen(false);
              setEditing(null);
            }}
          />
        )}

        {rateCards.length === 0 && !formOpen && (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <Ship className="h-8 w-8 opacity-40" />
            No rate card rows yet. Add one so the AI pipeline can auto-price quotation emails.
          </div>
        )}

        {rateCards.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Lane</th>
                  <th className="px-3 py-2 font-medium">Mode / Type</th>
                  <th className="px-3 py-2 font-medium">Base Rate</th>
                  <th className="px-3 py-2 font-medium">Fuel / Port / Margin</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  {canEdit && <th className="px-3 py-2 font-medium text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {rateCards.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-foreground">
                        {r.origin} → {r.destination}
                      </p>
                      {r.carrier && <p className="text-xs text-muted-foreground">{r.carrier}</p>}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground">
                      {MODE_LABELS[r.mode]}
                      {r.containerType ? ` · ${CONTAINER_LABELS[r.containerType]}` : ""}
                    </td>
                    <td className="px-3 py-2.5 font-medium">{formatINR(r.baseRate)}</td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground">
                      {r.fuelSurchargePercent}% · {formatINR(r.portCharges)} · {r.marginPercent}%
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={r.isActive ? "success" : "outline"}>
                        {r.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    {canEdit && (
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              setEditing(r);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => handleDelete(r.id)}>
                            {deletingId === r.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5 text-danger" />
                            )}
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

