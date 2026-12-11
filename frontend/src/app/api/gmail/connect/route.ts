import { NextResponse } from "next/server";
import { BACKEND_URL, getSessionToken } from "@/lib/session";

/**
 * GET /api/gmail/connect — fetches the Google OAuth consent URL from the
 * backend (authenticated via Bearer token, same-origin cookie-less call)
 * and redirects the browser to it. We can't link the browser directly to
 * the Express backend's OAuth endpoint because the session cookie is
 * scoped to this Next.js origin and wouldn't be sent cross-origin.
 */
export async function GET(request: Request) {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const backendRes = await fetch(`${BACKEND_URL}/api/gmail/oauth/url`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  const data = await backendRes.json().catch(() => ({}));
  if (!backendRes.ok || !data.url) {
    const message = encodeURIComponent(data.error ?? "Could not start Gmail connection.");
    return NextResponse.redirect(new URL(`/inbox?error=${message}`, request.url));
  }

  return NextResponse.redirect(data.url);
}
