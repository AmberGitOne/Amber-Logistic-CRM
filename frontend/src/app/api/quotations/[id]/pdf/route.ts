import { NextResponse } from "next/server";
import { BACKEND_URL, getSessionToken } from "@/lib/session";

/**
 * GET /api/quotations/[id]/pdf — streams the quotation PDF from the Express
 * backend. The bytes are passed through untouched (not parsed as JSON), so
 * the browser can preview it in an iframe or download it.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const download = new URL(request.url).searchParams.get("download") === "1" ? "?download=1" : "";
  const backendRes = await fetch(`${BACKEND_URL}/api/quotations/${id}/pdf${download}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!backendRes.ok) {
    const data = await backendRes.json().catch(() => ({}));
    return NextResponse.json(data, { status: backendRes.status });
  }

  const bytes = await backendRes.arrayBuffer();
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": backendRes.headers.get("Content-Disposition") ?? "inline",
    },
  });
}
