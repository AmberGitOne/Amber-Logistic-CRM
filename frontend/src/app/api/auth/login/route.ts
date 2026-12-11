import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { BACKEND_URL, SESSION_COOKIE_NAME } from "@/lib/session";

/**
 * POST /api/auth/login
 * Proxies the login request to the Express backend, then stores the
 * returned JWT in an httpOnly cookie on the Next.js origin so all
 * subsequent server-rendered pages/route handlers can read it.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  if (!body?.username || !body?.password) {
    return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
  }

  const backendRes = await fetch(`${BACKEND_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await backendRes.json().catch(() => ({}));

  if (!backendRes.ok) {
    return NextResponse.json(
      { error: data.error ?? "Invalid username or password" },
      { status: backendRes.status }
    );
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, data.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 12, // 12 hours
    path: "/",
  });

  return NextResponse.json({ user: data.user });
}
