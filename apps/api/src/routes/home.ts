// ホーム画面（docs/07-api.md GET /api/home）と、メニューに出す件数（GET /api/nav）。
import { Router } from "express";
import { and, companies, count, eq, gte, lt, schedules, users, type Db } from "@job-hunt/db";
import {
  COMPANY_STATUSES,
  type CompanyStatus,
  type HomeResponse,
  type NavResponse,
} from "@job-hunt/shared";
import { requireAuth } from "../middleware/auth";
import { selectSchedules, toScheduleItem } from "../schedules/rows";

export const homeRouter = Router();

const DAY_MS = 24 * 60 * 60 * 1000;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
/** ホームに出す「これからの予定」の日数・件数 */
const UPCOMING_DAYS = 7;
const UPCOMING_LIMIT = 20;
/** ホームに出す未確認の候補の件数（全体の件数は別に返す） */
const PENDING_PREVIEW = 2;

/** 日本時間の今日の 0 時 */
export function startOfJstDay(now: Date): Date {
  const jst = now.getTime() + JST_OFFSET_MS;
  return new Date(jst - (jst % DAY_MS) - JST_OFFSET_MS);
}

/** 確認を待っている候補：今日（日本時間）以降のもの。過ぎた日の候補は確認しても意味がないので数えない */
function waitingCandidates(today: Date) {
  return and(eq(schedules.status, "pending"), gte(schedules.startsAt, today));
}

async function pendingCount(db: Db, userId: string, today: Date): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(schedules)
    .where(and(eq(schedules.userId, userId), waitingCandidates(today)));
  return row?.n ?? 0;
}

async function lastSyncedAt(db: Db, userId: string): Promise<string | null> {
  const [row] = await db
    .select({ at: users.lastSyncedAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row?.at?.toISOString() ?? null;
}

homeRouter.get("/api/home", requireAuth, async (_req, res) => {
  const { db, userId } = res.locals;
  const today = startOfJstDay(new Date());
  const until = new Date(today.getTime() + UPCOMING_DAYS * DAY_MS);

  const [pendingTotal, pendingRows, upcomingRows, statusRows, syncedAt] = await Promise.all([
    pendingCount(db, userId, today),
    selectSchedules(db, userId, waitingCandidates(today), PENDING_PREVIEW),
    selectSchedules(
      db,
      userId,
      and(
        eq(schedules.status, "registered"),
        gte(schedules.startsAt, today),
        lt(schedules.startsAt, until),
      ),
      UPCOMING_LIMIT,
    ),
    db
      .select({ status: companies.status, n: count() })
      .from(companies)
      .where(eq(companies.userId, userId))
      .groupBy(companies.status),
    lastSyncedAt(db, userId),
  ]);

  const statusCounts = Object.fromEntries(COMPANY_STATUSES.map((s) => [s, 0])) as Record<
    CompanyStatus,
    number
  >;
  for (const row of statusRows) statusCounts[row.status] = row.n;

  const body: HomeResponse = {
    pending: { count: pendingTotal, items: pendingRows.map(toScheduleItem) },
    upcoming: upcomingRows.map(toScheduleItem),
    statusCounts,
    totalCompanies: statusRows.reduce((sum, row) => sum + row.n, 0),
    lastSyncedAt: syncedAt,
  };
  res.json(body);
});

homeRouter.get("/api/nav", requireAuth, async (_req, res) => {
  const { db, userId } = res.locals;
  const [pendingTotal, syncedAt] = await Promise.all([
    pendingCount(db, userId, startOfJstDay(new Date())),
    lastSyncedAt(db, userId),
  ]);
  const body: NavResponse = { pendingCount: pendingTotal, lastSyncedAt: syncedAt };
  res.json(body);
});
