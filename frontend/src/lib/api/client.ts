import { BACKEND_URL, getSessionToken } from "@/lib/session";

export interface ApiResult<T> {
  data: T | null;
  /** True when the backend could not be reached or returned a non-2xx response. */
  isError: boolean;
  /** Human-readable reason, only set when isError is true. */
  errorMessage?: string;
}

/**
 * Server-only fetch helper that attaches the current session's JWT (read
 * from the Next.js httpOnly cookie) as a Bearer token and calls the Express
 * backend. Always fetches fresh (no caching) since this is CRM data.
 *
 * Unlike a plain fetch wrapper, this returns a structured result so callers
 * can tell the difference between "the org genuinely has no records yet"
 * and "the backend is unreachable right now" — the UI shows a retry banner
 * only in the second case instead of silently rendering empty data.
 *
 * `middleware.ts` already guarantees a session cookie exists before these
 * pages render, so a missing token here means the cookie expired between
 * the middleware check and this fetch — treated the same as a backend
 * outage from the UI's point of view (ask the user to refresh/retry).
 */
export async function apiFetch<T>(path: string): Promise<ApiResult<T>> {
  const token = await getSessionToken();
  if (!token) {
    return { data: null, isError: true, errorMessage: "Session expired. Please sign in again." };
  }

  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      // Avoid hanging the page render forever if the backend is down.
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    console.error(`[apiFetch] ${path} failed`, err);
    return {
      data: null,
      isError: true,
      errorMessage: "Could not reach the server. It may be starting up or temporarily down.",
    };
  }

  if (!res.ok) {
    console.error(`[apiFetch] ${path} -> ${res.status}`);
    return {
      data: null,
      isError: true,
      errorMessage: `The server responded with an error (HTTP ${res.status}).`,
    };
  }

  try {
    const data = (await res.json()) as T;
    return { data, isError: false };
  } catch (err) {
    console.error(`[apiFetch] ${path} returned invalid JSON`, err);
    return { data: null, isError: true, errorMessage: "The server sent an unexpected response." };
  }
}
