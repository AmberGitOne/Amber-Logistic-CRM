import { NextResponse } from "next/server";
import { BACKEND_URL, getSessionToken } from "@/lib/session";

/** GET /api/ai-quotation/threads/[id] — proxies to the Express backend for one thread's AI classification/extraction detail. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const backendRes = await fetch(`${BACKEND_URL}/api/ai-quotation/threads/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  const data = await backendRes.json().catch(() => ({}));
  return NextResponse.json(data, { status: backendRes.status });
}
