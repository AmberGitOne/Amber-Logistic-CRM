import { cookies } from "next/headers";
import { cache } from "react";

export const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME ?? "fp_session";
export const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  role: string;
  organization: { id: string; name: string };
}

/** Reads the session token from the Next.js httpOnly cookie (server-side only). */
export async function getSessionToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(SESSION_COOKIE_NAME)?.value;
}

/**
 * Fetches the current user from the backend using the session token.
 * Returns null if there is no session, it's invalid/expired, or the
 * backend is temporarily unreachable (a short timeout prevents the whole
 * page from hanging if the API is down).
 *
 * Wrapped in React's `cache()` so that multiple call sites during the same
 * server render (e.g. the persistent shell layout AND a page that also
 * needs the user) share one in-flight request instead of firing it twice.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const token = await getSessionToken();
  if (!token) return null;

  try {
    const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.user as AuthUser;
  } catch {
    return null;
  }
});
