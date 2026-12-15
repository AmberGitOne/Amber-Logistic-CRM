"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Loader2, Paperclip, X, Download, Trash2, ArchiveRestore } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { TruckLoader } from "@/components/shared/truck-loader";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatFileSize } from "@/lib/utils";
import type { EmailThread, EmailTag, EmailStatus, AttachmentMeta, GmailLabel } from "@/lib/gmail-types";
import { EmailTagBadge } from "@/components/inbox/email-badges";
import { LabelPicker } from "@/components/inbox/label-picker";
import { AiQuotationPanel } from "@/components/inbox/ai-quotation-panel";
import { StatusStepper } from "@/components/inbox/status-stepper";

interface Message {
  id: string;
  subject: string;
  from: { name: string | null; email: string };
  to: string;
  date: string;
  bodyHtml: string | null;
  bodyText: string | null;
  attachments: AttachmentMeta[];
}

export function ThreadDetail({
  thread,
  allLabels,
  isInTrash = false,
  trashPending = false,
  untrashPending = false,
  deletePending = false,
  onUpdate,
  onTrash,
  onUntrash,
  onDeleteForever,
}: {
  thread: EmailThread;
  allLabels: GmailLabel[];
  /** True when the reading pane is showing a thread from the Trash folder — swaps the toolbar icon to "restore" + "delete forever", same as real Gmail. */
  isInTrash?: boolean;
  /** True while the parent's trash/untrash/delete request (+ its follow-up resync) is in flight — shows the truck loader on the relevant toolbar button. */
  trashPending?: boolean;
  untrashPending?: boolean;
  deletePending?: boolean;
  onUpdate: (patch: Partial<EmailThread>) => void;
  onTrash?: () => void;
  onUntrash?: () => void;
  onDeleteForever?: () => void;
}) {
  // Note: this component is remounted via key={thread.id} in the parent
  // (InboxView) whenever the selected thread changes, so all of this
  // state naturally resets on thread switch without needing to reset it
  // manually inside an effect (which would trigger cascading re-renders).
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [replyBody, setReplyBody] = useState("");
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/gmail/threads/${thread.id}/messages`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setMessages(data.messages ?? []);
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [thread.id]);

  async function patchThread(body: Record<string, unknown>) {
    const res = await fetch(`/api/gmail/threads/${thread.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.thread) {
      onUpdate({
        tag: data.thread.tag.toLowerCase(),
        status: data.thread.status.toLowerCase(),
        remark: data.thread.remark,
      });
    }
    return res.ok;
  }

  async function handleTagChange(tag: EmailTag) {
    await patchThread({ tag: tag.toUpperCase() });
  }

  async function handleStatusChange(status: EmailStatus) {
    await patchThread({ status: status.toUpperCase() });
  }

  async function handleSaveRemark(nextRemark: string) {
    await patchThread({ remark: nextRemark || null });
  }

  function addReplyFiles(newFiles: FileList | null) {
    if (!newFiles) return;
    setReplyFiles((prev) => [...prev, ...Array.from(newFiles)]);
  }

  function removeReplyFile(index: number) {
    setReplyFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleReply() {
    if (!replyBody.trim()) return;
    setSending(true);
    setSendError(null);
    try {
      const last = messages?.[messages.length - 1];
      const formData = new FormData();
      formData.set("to", last?.from.email ?? thread.fromEmail);
      formData.set("subject", thread.subject);
      formData.set("body", replyBody.replace(/\n/g, "<br/>"));
      for (const f of replyFiles) formData.append("attachments", f);

      const res = await fetch(`/api/gmail/threads/${thread.id}/reply`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSendError(data.error ?? "Could not send reply.");
        return;
      }
      setReplyBody("");
      setReplyFiles([]);
      onUpdate({ status: "answered", tag: "new" });
      const msgsRes = await fetch(`/api/gmail/threads/${thread.id}/messages`, {
        cache: "no-store",
      });
      const msgsData = await msgsRes.json().catch(() => ({}));
      if (msgsRes.ok) setMessages(msgsData.messages ?? []);
    } catch {
      setSendError("Could not reach the server. Please try again.");
    } finally {
      setSending(false);
    }
  }


  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-col items-start gap-2 px-3 py-3 sm:gap-3 sm:px-5 sm:py-4">
        <div className="flex w-full flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">{thread.subject}</p>
            <p className="text-xs text-muted-foreground">
              {thread.fromName ?? thread.fromEmail} · {thread.fromEmail}
            </p>
          </div>
          <EmailTagBadge tag={thread.tag} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={thread.tag}
            onChange={(e) => handleTagChange(e.target.value as EmailTag)}
            className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground"
          >
            <option value="new">Tag: New</option>
            <option value="unanswered">Tag: Unanswered</option>
          </select>

          <LabelPicker
            threadId={thread.id}
            currentLabelIds={thread.labelIds}
            allLabels={allLabels}
            onChanged={(newLabelIds) => onUpdate({ labelIds: newLabelIds })}
          />

          {/* Gmail-style trash/restore toolbar icons — each swaps to the
              truck loader and disables while its request + follow-up
              resync is in flight. */}
          {isInTrash ? (
            <>
              <button
                onClick={onUntrash}
                disabled={untrashPending || deletePending}
                title="Move to Inbox"
                className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-60"
              >
                {untrashPending ? (
                  <TruckLoader size="xs" />
                ) : (
                  <>
                    <ArchiveRestore className="h-3.5 w-3.5" />
                    Move to Inbox
                  </>
                )}
              </button>
              <button
                onClick={onDeleteForever}
                disabled={untrashPending || deletePending}
                title="Delete forever"
                className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-danger-soft disabled:pointer-events-none disabled:opacity-60"
              >
                {deletePending ? (
                  <TruckLoader size="xs" />
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete forever
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              onClick={onTrash}
              disabled={trashPending}
              title="Delete"
              className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-60"
            >
              {trashPending ? (
                <TruckLoader size="xs" />
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </>
              )}
            </button>
          )}
        </div>

        {thread.labelIds.some((id) => allLabels.some((l) => l.type === "user" && l.id === id)) && (
          <div className="flex flex-wrap gap-1.5">
            {allLabels
              .filter((l) => l.type === "user" && thread.labelIds.includes(l.id))
              .map((l) => (
                <span
                  key={l.id}
                  className="flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: l.color?.backgroundColor ?? "#999999",
                    color: l.color?.textColor ?? "#ffffff",
                  }}
                >
                  {l.name}
                </span>
              ))}
          </div>
        )}
      </CardHeader>


      <CardContent className="flex-1 space-y-3 overflow-y-auto p-3 sm:space-y-4 sm:p-5">
        <StatusStepper
          status={thread.status}
          remark={thread.remark ?? ""}
          onStatusChange={handleStatusChange}
          onRemarkSave={handleSaveRemark}
        />

        <AiQuotationPanel emailThreadId={thread.id} />

        {loadingMessages ? (
          <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading messages…
          </div>
        ) : (
          <div className="space-y-3">
            {(messages ?? []).map((m) => (
              <div key={m.id} className="rounded-lg border border-border p-2.5 sm:p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">
                    {m.from.name ?? m.from.email}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {m.date ? formatDateTime(new Date(m.date)) : ""}
                  </p>
                </div>
                {m.bodyHtml ? (
                  <div
                    className="prose prose-sm mt-2 max-w-none text-sm text-foreground"
                    dangerouslySetInnerHTML={{ __html: m.bodyHtml }}
                  />
                ) : (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">
                    {m.bodyText ?? ""}
                  </p>
                )}
                {m.attachments.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-2">
                    {m.attachments.map((a) => (
                      <a
                        key={a.attachmentId}
                        href={`/api/gmail/messages/${m.id}/attachments/${a.attachmentId}?filename=${encodeURIComponent(a.filename)}&mimeType=${encodeURIComponent(a.mimeType)}`}
                        className="flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs text-foreground hover:bg-muted"
                      >
                        <Paperclip className="h-3 w-3 shrink-0" />
                        <span className="max-w-[160px] truncate">{a.filename}</span>
                        <span className="text-muted-foreground">({formatFileSize(a.size)})</span>
                        <Download className="h-3 w-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <div className="border-t border-border p-2.5 sm:p-4">
        <textarea
          value={replyBody}
          onChange={(e) => setReplyBody(e.target.value)}
          placeholder="Write a reply…"
          rows={2}
          className="min-h-[52px] w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[72px]"
        />

        {replyFiles.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {replyFiles.map((f, i) => (
              <span
                key={`${f.name}-${i}`}
                className="flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs text-foreground"
              >
                <Paperclip className="h-3 w-3 shrink-0" />
                <span className="max-w-[160px] truncate">{f.name}</span>
                <span className="text-muted-foreground">({formatFileSize(f.size)})</span>
                <button onClick={() => removeReplyFile(i)} className="ml-0.5 rounded-full hover:bg-muted">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            addReplyFiles(e.target.files);
            e.target.value = "";
          }}
        />

        {sendError && <p className="mt-1.5 text-xs text-danger">{sendError}</p>}
        <div className="mt-2 flex items-center justify-between">
          <Button size="sm" variant="ghost" onClick={() => fileInputRef.current?.click()}>
            <Paperclip className="h-3.5 w-3.5" />
            Attach
          </Button>
          <Button size="sm" onClick={handleReply} disabled={sending || !replyBody.trim()}>
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {sending ? "Sending…" : "Send Reply"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
