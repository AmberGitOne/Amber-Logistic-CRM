import { NextResponse } from "next/server";
import { BACKEND_URL, getSessionToken } from "@/lib/session";

/**
 * GET /api/settings — proxies to the Express backend to fetch the current
 * org's company profile / workspace settings.
 */
export async function GET() {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const backendRes = await fetch(`${BACKEND_URL}/api/settings`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  const data = await backendRes.json().catch(() => ({}));
  return NextResponse.json(data, { status: backendRes.status });
}

/**
 * PATCH /api/settings — proxies to the Express backend to update the
 * current org's company profile. The backend enforces that only
 * ADMIN / DEVELOPER_ADMIN roles may write.
 */
export async function PATCH(request: Request) {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const backendRes = await fetch(`${BACKEND_URL}/api/settings`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await backendRes.json().catch(() => ({}));
  return NextResponse.json(data, { status: backendRes.status });
}
