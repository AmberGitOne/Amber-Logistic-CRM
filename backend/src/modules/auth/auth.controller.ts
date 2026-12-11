import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "@/config/prisma";
import { env } from "@/config/env";
import { signSession } from "@/common/jwt";
import { loginSchema } from "@/modules/auth/auth.schema";
import { HttpError } from "@/middleware/error-handler";

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.nodeEnv === "production",
  maxAge: 1000 * 60 * 60 * 12, // 12 hours
  path: "/",
};

/**
 * POST /api/auth/login
 * There is intentionally no "register" or "forgot password" endpoint —
 * usernames/passwords are seeded directly into the database by us when a
 * client signs up for the monthly subscription.
 */
export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid input");
  }
  const { username, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { username: username.trim().toLowerCase() },
    include: { organization: true },
  });

  if (!user || !user.isActive) {
    throw new HttpError(401, "Invalid username or password");
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new HttpError(401, "Invalid username or password");
  }

  const token = signSession({
    sub: user.id,
    organizationId: user.organizationId,
    username: user.username,
    role: user.role,
  });

  res.cookie(env.cookieName, token, COOKIE_OPTIONS);
  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      organization: { id: user.organization.id, name: user.organization.name },
    },
  });
}

/** POST /api/auth/logout */
export async function logout(_req: Request, res: Response) {
  res.clearCookie(env.cookieName, { path: "/" });
  res.json({ success: true });
}

/** GET /api/auth/me — used by the frontend to check the current session */
export async function me(req: Request, res: Response) {
  const session = req.session!;
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: { organization: true },
  });

  if (!user || !user.isActive) {
    throw new HttpError(401, "Not authenticated");
  }

  res.json({
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      organization: { id: user.organization.id, name: user.organization.name },
    },
  });
}
