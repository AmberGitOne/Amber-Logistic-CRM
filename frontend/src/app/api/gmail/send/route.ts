import { NextResponse } from "next/server";
import { BACKEND_URL, getSessionToken } from "@/lib/session";

/**
 * POST /api/gmail/send — proxies to the Express backend to send a
 * brand-new email (Compose), including any file attachments.
 * Forwards the incoming multipart/form-data body as-is (not re-parsed)
 * so large file uploads stream straight through to the backend.
 */
export async function POST(request: Request) {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const formData = await request.formData();

  const backendRes = await fetch(`${BACKEND_URL}/api/gmail/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const data = await backendRes.json().catch(() => ({}));
  return NextResponse.json(data, { status: backendRes.status });
}
