import { Router } from "express";
import { login, logout, me } from "@/modules/auth/auth.controller";
import { requireAuth } from "@/middleware/auth";
import { asyncHandler } from "@/common/async-handler";

export const authRouter = Router();

authRouter.post("/login", asyncHandler(login));
authRouter.post("/logout", asyncHandler(logout));
authRouter.get("/me", requireAuth, asyncHandler(me));
