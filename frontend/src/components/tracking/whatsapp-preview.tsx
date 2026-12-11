import { Check, CheckCheck } from "lucide-react";
import type { Shipment } from "@/lib/types";

function milestoneMessage(s: Shipment): string {
  const last = [...s.milestones].reverse().find((m) => m.completed);
  if (!last) return `Your shipment ${s.reference} has been booked. We'll keep you updated.`;
  const base = `📦 ${s.reference}: ${last.label}.`;
  if (s.hasException) return `${base}\n⚠️ ${s.exceptionNote}`;
  return `${base} Next stop: destination port.`;
}

export function WhatsAppPreview({ shipment }: { shipment: Shipment }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="flex items-center gap-2 bg-[#075e54] px-4 py-2.5 text-white">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
          FP
        </div>
        <div>
          <p className="text-sm font-semibold leading-tight">FreightPilot Updates</p>
          <p className="text-[10px] leading-tight text-emerald-100">via WhatsApp Business</p>
        </div>
      </div>
      <div
        className="space-y-2 p-4"
        style={{
          backgroundColor: "#e5ddd5",
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(0,0,0,0.04) 1px, transparent 0)",
          backgroundSize: "14px 14px",
        }}
      >
        <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-none bg-[#dcf8c6] px-3 py-2 text-xs shadow-sm">
          <p className="whitespace-pre-line text-slate-800">{milestoneMessage(shipment)}</p>
          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500">
            <span>4:32 PM</span>
            <CheckCheck className="h-3 w-3 text-blue-500" />
          </div>
        </div>
        {shipment.hasException && (
          <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-none bg-[#dcf8c6] px-3 py-2 text-xs shadow-sm">
            <p className="text-slate-800">
              Our team is on it — expected resolution within 24 hours. Reply if you
              have questions.
            </p>
            <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500">
              <span>4:33 PM</span>
              <Check className="h-3 w-3 text-slate-500" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
