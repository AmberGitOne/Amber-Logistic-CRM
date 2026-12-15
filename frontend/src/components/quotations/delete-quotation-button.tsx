"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Deletes one quotation after confirmation, then re-renders the page's server data. */
export function DeleteQuotationButton({ dbId, enquiryRef }: { dbId: string; enquiryRef: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!window.confirm(`Delete quotation ${enquiryRef}? This can't be undone.`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/quotations/${encodeURIComponent(dbId)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        window.alert(data.error ?? "Could not delete this quotation.");
        return;
      }
      router.refresh();
    } catch {
      window.alert("Could not reach the server. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Button size="sm" variant="destructive" onClick={handleDelete} disabled={deleting}>
      {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
      Delete
    </Button>
  );
}
