// 締切・予定（候補を含む）（docs/07-api.md「締切・予定」）。どの API もログイン中のユーザーの予定だけを扱う。
// 登録済みの予定は Google カレンダーの予定と対になる（googleEventId）。
import { Router, type Response } from "express";
import { and, companies, eq, gte, lte, ne, schedules, type Db } from "@job-hunt/db";
import type { ScheduleItem, ScheduleListResponse } from "@job-hunt/shared";
import { sendError } from "../errors";
import { buildCalendarEvent, type CalendarApi } from "../google/calendar";
import {
  CalendarUnavailableError,
  getUserCalendar,
  toCalendarUnavailable,
} from "../google/user-calendar";
import { requireAuth } from "../middleware/auth";
import { selectSchedules, toScheduleItem, type ScheduleRow } from "../schedules/rows";
import {
  parseScheduleCreate,
  parseScheduleListQuery,
  parseScheduleUpdate,
} from "./schedule-params";
import { isUuid } from "./validation";

export const schedulesRouter = Router();

/** 一覧で返す上限 */
const LIST_LIMIT = 500;

function scheduleNotFound(res: Response) {
  sendError(res, 404, "not_found", "予定が見つかりません");
}

async function findOwnSchedule(db: Db, userId: string, id: unknown): Promise<ScheduleRow | null> {
  if (!isUuid(id)) return null;
  const [row] = await selectSchedules(db, userId, eq(schedules.id, id), 1);
  return row ?? null;
}

/** 企業が自分のものか確かめて、名前を返す。null（企業なし）はそのまま */
async function findCompanyName(
  db: Db,
  userId: string,
  companyId: string | null,
): Promise<{ ok: true; name: string | null } | { ok: false }> {
  if (!companyId) return { ok: true, name: null };
  const [row] = await db
    .select({ name: companies.name })
    .from(companies)
    .where(and(eq(companies.id, companyId), eq(companies.userId, userId)))
    .limit(1);
  return row ? { ok: true, name: row.name } : { ok: false };
}

/** カレンダーを使う処理を行い、使えなかったら画面に出せるエラーを返す */
async function withCalendar<T>(
  res: Response,
  db: Db,
  userId: string,
  fn: (calendar: CalendarApi) => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false }> {
  try {
    const calendar = await getUserCalendar(db, userId);
    return { ok: true, value: await fn(calendar) };
  } catch (err) {
    const converted = toCalendarUnavailable(err);
    if (converted instanceof CalendarUnavailableError) {
      sendError(res, converted.status, converted.code, converted.message);
      return { ok: false };
    }
    throw converted;
  }
}

async function respondWithSchedule(
  res: Response,
  db: Db,
  userId: string,
  id: string,
  status = 200,
) {
  const row = await findOwnSchedule(db, userId, id);
  if (!row) {
    scheduleNotFound(res);
    return;
  }
  const body: ScheduleItem = toScheduleItem(row);
  res.status(status).json(body);
}

/** 候補・予定の一覧（削除したものは出さない） */
schedulesRouter.get("/api/schedules", requireAuth, async (req, res) => {
  const parsed = parseScheduleListQuery(req.query);
  if (!parsed.ok) {
    sendError(res, 400, "bad_request", parsed.message);
    return;
  }
  const { status, companyId, from, to } = parsed.value;
  const { db, userId } = res.locals;
  const rows = await selectSchedules(
    db,
    userId,
    and(
      status ? eq(schedules.status, status) : ne(schedules.status, "dismissed"),
      companyId ? eq(schedules.companyId, companyId) : undefined,
      from ? gte(schedules.startsAt, from) : undefined,
      to ? lte(schedules.startsAt, to) : undefined,
    ),
    LIST_LIMIT,
  );
  const body: ScheduleListResponse = { items: rows.map(toScheduleItem) };
  res.json(body);
});

/** 予定を手入力で追加し、そのままカレンダーに登録する */
schedulesRouter.post("/api/schedules", requireAuth, async (req, res) => {
  const parsed = parseScheduleCreate(req.body);
  if (!parsed.ok) {
    sendError(res, 400, "bad_request", parsed.message);
    return;
  }
  const { db, userId } = res.locals;
  const fields = parsed.value;
  const company = await findCompanyName(db, userId, fields.companyId);
  if (!company.ok) {
    sendError(res, 400, "bad_request", "企業が見つかりません");
    return;
  }
  // 先にカレンダーへ登録し、成功したときだけ保存する（ID は先に決めてカレンダーの予定に残す）
  const id = crypto.randomUUID();
  const created = await withCalendar(res, db, userId, (calendar) =>
    calendar.insertEvent(
      buildCalendarEvent({ id, ...fields, companyName: company.name, emailSubject: null }),
    ),
  );
  if (!created.ok) return;
  await db.insert(schedules).values({
    id,
    userId,
    ...fields,
    status: "registered",
    googleEventId: created.value,
    registeredAt: new Date(),
  });
  await respondWithSchedule(res, db, userId, id, 201);
});

/** 候補・予定の修正。登録済みならカレンダーの予定も直す */
schedulesRouter.patch("/api/schedules/:id", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const row = await findOwnSchedule(db, userId, req.params.id);
  if (!row) {
    scheduleNotFound(res);
    return;
  }
  const parsed = parseScheduleUpdate(req.body);
  if (!parsed.ok) {
    sendError(res, 400, "bad_request", parsed.message);
    return;
  }
  const changes = parsed.value;
  const companyId = changes.companyId !== undefined ? changes.companyId : row.companyId;
  const company = await findCompanyName(db, userId, companyId);
  if (!company.ok) {
    sendError(res, 400, "bad_request", "企業が見つかりません");
    return;
  }

  let googleEventId = row.googleEventId;
  if (row.status === "registered" && googleEventId) {
    const eventId = googleEventId;
    const event = buildCalendarEvent({
      id: row.id,
      title: changes.title ?? row.title,
      kind: changes.kind ?? row.kind,
      startsAt: changes.startsAt ?? row.startsAt,
      companyName: company.name,
      emailSubject: row.emailSubject,
    });
    const synced = await withCalendar(res, db, userId, async (calendar) =>
      // カレンダーで消されていたら作り直す
      (await calendar.patchEvent(eventId, event)) ? eventId : calendar.insertEvent(event),
    );
    if (!synced.ok) return;
    googleEventId = synced.value;
  }

  await db
    .update(schedules)
    .set({ ...changes, googleEventId })
    .where(and(eq(schedules.id, row.id), eq(schedules.userId, userId)));
  await respondWithSchedule(res, db, userId, row.id);
});

/** 候補を「登録」：カレンダーに予定を作って registered にする（登録済みならそのまま返す） */
schedulesRouter.post("/api/schedules/:id/register", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const row = await findOwnSchedule(db, userId, req.params.id);
  if (!row) {
    scheduleNotFound(res);
    return;
  }
  if (row.status === "registered" && row.googleEventId) {
    res.json(toScheduleItem(row));
    return;
  }
  const created = await withCalendar(res, db, userId, (calendar) =>
    calendar.insertEvent(buildCalendarEvent(row)),
  );
  if (!created.ok) return;
  await db
    .update(schedules)
    .set({ status: "registered", googleEventId: created.value, registeredAt: new Date() })
    .where(and(eq(schedules.id, row.id), eq(schedules.userId, userId)));
  await respondWithSchedule(res, db, userId, row.id);
});

/** 候補・予定を「削除」：dismissed にする（行は残す）。登録済みならカレンダーの予定も消す */
schedulesRouter.post("/api/schedules/:id/dismiss", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const row = await findOwnSchedule(db, userId, req.params.id);
  if (!row) {
    scheduleNotFound(res);
    return;
  }
  const eventId = row.googleEventId;
  if (eventId) {
    const deleted = await withCalendar(res, db, userId, (calendar) =>
      calendar.deleteEvent(eventId),
    );
    if (!deleted.ok) return;
  }
  await db
    .update(schedules)
    .set({ status: "dismissed", googleEventId: null })
    .where(and(eq(schedules.id, row.id), eq(schedules.userId, userId)));
  await respondWithSchedule(res, db, userId, row.id);
});
