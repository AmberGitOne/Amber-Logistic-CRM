import {
  Inbox,
  Send,
  FileEdit,
  Star,
  AlertTriangle,
  Trash2,
  Archive,
  type LucideIcon,
} from "lucide-react";
import type { EmailThread } from "@/lib/gmail-types";

export type FolderKey =
  | "inbox"
  | "sent"
  | "drafts"
  | "starred"
  | "important"
  | "spam"
  | "trash"
  | "all";

export interface FolderMeta {
  key: FolderKey;
  label: string;
  icon: LucideIcon;
  /** Gmail label this folder corresponds to; "all" has none (union of everything). */
  gmailLabel?: string;
}

export const MAIL_FOLDERS: FolderMeta[] = [
  { key: "inbox", label: "Inbox", icon: Inbox, gmailLabel: "INBOX" },
  { key: "sent", label: "Sent", icon: Send, gmailLabel: "SENT" },
  { key: "drafts", label: "Drafts", icon: FileEdit, gmailLabel: "DRAFT" },
  { key: "starred", label: "Starred", icon: Star, gmailLabel: "STARRED" },
  { key: "important", label: "Important", icon: AlertTriangle, gmailLabel: "IMPORTANT" },
  { key: "spam", label: "Spam", icon: AlertTriangle, gmailLabel: "SPAM" },
  { key: "trash", label: "Trash", icon: Trash2, gmailLabel: "TRASH" },
  { key: "all", label: "All Mail", icon: Archive },
];

/** True if a thread belongs in the given Gmail-style folder, based on its raw labelIds. */
export function threadInFolder(thread: EmailThread, folder: FolderKey): boolean {
  if (folder === "all") return true;
  const meta = MAIL_FOLDERS.find((f) => f.key === folder);
  if (!meta?.gmailLabel) return true;
  return thread.labelIds.includes(meta.gmailLabel);
}

/** Per-folder unread count, for the sidebar badges (mirrors Gmail's bold counters). */
export function countUnreadInFolder(threads: EmailThread[], folder: FolderKey): number {
  return threads.filter((t) => threadInFolder(t, folder) && t.isUnread).length;
}

/** Total thread count in a folder, for the pill badges in the horizontal folder bar (e.g. "Inbox 28"). */
export function countInFolder(threads: EmailThread[], folder: FolderKey): number {
  return threads.filter((t) => threadInFolder(t, folder)).length;
}

/** True if a thread carries the given custom (or any) Gmail label id — used when a label is selected in the sidebar instead of a system folder. */
export function threadHasLabel(thread: EmailThread, labelId: string): boolean {
  return thread.labelIds.includes(labelId);
}
