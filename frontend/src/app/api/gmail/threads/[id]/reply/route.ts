import { NextResponse } from "next/server";
import { BACKEND_URL, getSessionToken } from "@/lib/session";

/**
 * POST /api/gmail/threads/[id]/reply — proxies to the Express backend to
 * send a reply within a Gmail thread, including any file attachments.
 * Forwards the incoming multipart/form-data body as-is.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const formData = await request.formData();

  const backendRes = await fetch(`${BACKEND_URL}/api/gmail/threads/${id}/reply`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const data = await backendRes.json().catch(() => ({}));
  return NextResponse.json(data, { status: backendRes.status });
}
