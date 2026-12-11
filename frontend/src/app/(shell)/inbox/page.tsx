import { getGmailInbox } from "@/lib/api/gmail";
import { ErrorState } from "@/components/shared/error-state";
import { InboxView } from "@/components/inbox/inbox-view";

export default async function InboxPage() {
  const { status, threads, isError, errorMessage } = await getGmailInbox();

  if (isError) {
    return <ErrorState message={errorMessage} />;
  }

  return <InboxView initialStatus={status} initialThreads={threads} />;
}
