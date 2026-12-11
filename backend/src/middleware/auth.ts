import type { Request, Response, NextFunction } from "express";
import { env } from "@/config/env";
import { verifySession, type SessionPayload } from "@/common/jwt";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      session?: SessionPayload;
    }
  }
}

/**
 * Reads the session JWT from either:
 *  1. An `Authorization: Bearer <token>` header (used by the Next.js
 *     frontend's BFF route handlers when proxying requests), or
 *  2. The httpOnly cookie (used for direct same-origin API calls/testing).
 * Verifies it and attaches the decoded payload to req.session. Responds
 * 401 if missing/invalid.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined;
  const token = bearerToken ?? req.cookies?.[env.cookieName];

  if (!token) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  try {
    req.session = verifySession(token);
    next();
  } catch {
    return res.status(401).json({ error: "Session expired or invalid" });
  }
}
