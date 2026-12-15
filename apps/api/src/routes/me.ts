import { Router } from "express";
import { and, eq, gte, isNotNull, schedules, users, type Db } from "@job-hunt/db";
import type { MeResponse } from "@job-hunt/shared";
import { sendError } from "../errors";
import { getGoogleConnection } from "../google/account";
import { disconnectGoogle } from "../google/disconnect";
import { getUserCalendar } from "../google/user-calendar";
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

/** Gmail・カレンダー連携の解除。定期取得も止まる（リフレッシュトークンがなくなるため） */
meRouter.delete("/api/me/google", requireAuth, async (_req, res) => {
  const { db, userId } = res.locals;
  await disconnectGoogle(db, userId);
  res.status(204).end();
});

/**
 * アカウント削除で消すカレンダーの予定の上限。
 * Workers 無料プランは 1 回の起動での通信が 50 回までなので、それに収まる数にする
 */
const CALENDAR_DELETE_LIMIT = 40;

/** このアプリで登録した、これからの予定をカレンダーから消す（できなくても削除は続ける） */
async function deleteFutureCalendarEvents(db: Db, userId: string): Promise<number> {
  const rows = await db
    .select({ eventId: schedules.googleEventId })
    .from(schedules)
    .where(
      and(
        eq(schedules.userId, userId),
        isNotNull(schedules.googleEventId),
        gte(schedules.startsAt, new Date()),
      ),
    )
    .limit(CALENDAR_DELETE_LIMIT);
  if (rows.length === 0) return 0;
  let deleted = 0;
  try {
    const calendar = await getUserCalendar(db, userId);
    for (const { eventId } of rows) {
      try {
        await calendar.deleteEvent(eventId!);
        deleted++;
      } catch (err) {
        console.warn("カレンダーの予定を消せませんでした", String(err));
      }
    }
  } catch (err) {
    console.warn("カレンダーを使えないため、予定は消しませんでした", String(err));
  }
  return deleted;
}

/**
 * アカウントとデータの削除（docs/07-api.md DELETE /api/me）。
 * 本文 { deleteCalendarEvents: true } なら、このアプリで登録したこれからの予定もカレンダーから消す。
 * Google のトークンを無効にしてから User を消す（関連するデータは DB の削除連動で消える）
 */
meRouter.delete("/api/me", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const body: unknown = req.body;
  const deleteCalendarEvents =
    typeof body === "object" && body !== null && "deleteCalendarEvents" in body
      ? body.deleteCalendarEvents === true
      : false;

  if (deleteCalendarEvents) {
    const deleted = await deleteFutureCalendarEvents(db, userId);
    console.log("account delete: calendar events", { userId, deleted });
  }
  // TODO(F6): R2 のファイルを消す（ファイル機能を入れるときに足す）
  await disconnectGoogle(db, userId);
  await db.delete(users).where(eq(users.id, userId));
  console.log("account deleted", { userId });
  res.status(204).end();
});
