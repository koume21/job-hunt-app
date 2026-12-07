import { Router } from "express";
import { eq, users } from "@job-hunt/db";
import type { MeResponse } from "@job-hunt/shared";
import { sendError } from "../errors";
import { getGoogleConnection } from "../google/account";
import { requireAuth } from "../middleware/auth";

export const meRouter = Router();

/** 設定画面の表示（docs/07-api.md「設定・アカウント」） */
meRouter.get("/api/me", requireAuth, async (_req, res) => {
  const { db, userId } = res.locals;
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) {
    // セッションはあるのにユーザーがいない（削除された直後など）
    sendError(res, 401, "unauthorized", "ログインしてください");
    return;
  }

  const body: MeResponse = {
    name: user.name,
    email: user.email,
    image: user.image,
    google: await getGoogleConnection(db, userId),
    lastSyncedAt: user.lastSyncedAt?.toISOString() ?? null,
  };
  res.json(body);
});
