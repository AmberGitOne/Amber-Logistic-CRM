import { NextResponse } from "next/server";
import { BACKEND_URL, getSessionToken } from "@/lib/session";

async function proxy(method: "POST" | "DELETE", body?: unknown) {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    const backendRes = await fetch(`${BACKEND_URL}/api/whatsapp/connection`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await backendRes.json().catch(() => ({}));
    return NextResponse.json(data, { status: backendRes.status });
  } catch {
    return NextResponse.json({ error: "Could not reach the server." }, { status: 502 });
  }
}

/** POST /api/whatsapp/connection — finishes the Connect WhatsApp pop-up. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  return proxy("POST", body);
}

/** DELETE /api/whatsapp/connection — disconnects WhatsApp. */
export async function DELETE() {
  return proxy("DELETE");
}
