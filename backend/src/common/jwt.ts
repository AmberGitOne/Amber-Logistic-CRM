import jwt from "jsonwebtoken";
import { env } from "@/config/env";

export interface SessionPayload {
  sub: string; // user id
  organizationId: string;
  username: string;
  role: string;
}

export function signSession(payload: SessionPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });
}

export function verifySession(token: string): SessionPayload {
  return jwt.verify(token, env.jwtSecret) as SessionPayload;
}
