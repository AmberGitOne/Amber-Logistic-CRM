import { BACKEND_URL, getSessionToken } from "@/lib/session";

/**
 * GET /api/gmail/messages/[messageId]/attachments/[attachmentId]
 * Proxies to the Express backend and streams the attachment bytes back,
 * preserving Content-Type/Content-Disposition so the browser downloads it
 * with the original filename.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ messageId: string; attachmentId: string }> }
) {
  const { messageId, attachmentId } = await params;
  const token = await getSessionToken();
  if (!token) {
    return new Response("Not authenticated", { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const qs = searchParams.toString();

  const backendRes = await fetch(
    `${BACKEND_URL}/api/gmail/messages/${messageId}/attachments/${attachmentId}${qs ? `?${qs}` : ""}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  return new Response(backendRes.body, {
    status: backendRes.status,
    headers: {
      "Content-Type": backendRes.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Disposition": backendRes.headers.get("Content-Disposition") ?? "attachment",
    },
  });
}
