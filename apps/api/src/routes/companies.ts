// 企業（docs/07-api.md「企業（募集状況）」）。どの API もログイン中のユーザーの企業だけを扱う。
import { Router, type Response } from "express";
import {
  and,
  companies,
  count,
  desc,
  emails,
  eq,
  gte,
  inArray,
  ne,
  schedules,
  type Db,
} from "@job-hunt/db";
import type {
  CompanyDetail,
  CompanyListItem,
  CompanyListResponse,
  CompanyStatus,
} from "@job-hunt/shared";
import { fetchJobDescription } from "../companies/job-description";
import { linkGuessedEmails } from "../companies/link-emails";
import { sendError } from "../errors";
import { requireAuth } from "../middleware/auth";
import { selectSchedules, toScheduleItem } from "../schedules/rows";
import {
  parseCompanyCreate,
  parseCompanyUpdate,
  parseStatusFilter,
  sortCompanies,
} from "./company-params";
import { isUniqueViolation, isUuid } from "./validation";

export const companiesRouter = Router();

/** 企業の詳細に出すメールの数 */
const DETAIL_EMAIL_LIMIT = 50;

type CompanyRow = typeof companies.$inferSelect;

function companyNotFound(res: Response) {
  sendError(res, 404, "not_found", "企業が見つかりません");
}

function duplicateName(res: Response) {
  sendError(res, 409, "conflict", "同じ名前の企業がすでに登録されています");
}

/** 企業ごとの「次の予定」（登録済み・これから・一番近いもの）と、未確認の候補の数 */
async function loadScheduleSummary(db: Db, userId: string, companyIds: string[]) {
  const next = new Map<string, CompanyListItem["nextSchedule"]>();
  const pending = new Map<string, number>();
  if (companyIds.length === 0) return { next, pending };

  const upcoming = await db
    .select({
      id: schedules.id,
      title: schedules.title,
      kind: schedules.kind,
      startsAt: schedules.startsAt,
      companyId: schedules.companyId,
    })
    .from(schedules)
    .where(
      and(
        eq(schedules.userId, userId),
        eq(schedules.status, "registered"),
        gte(schedules.startsAt, new Date()),
        inArray(schedules.companyId, companyIds),
      ),
    )
    .orderBy(schedules.startsAt);
  for (const s of upcoming) {
    if (s.companyId && !next.has(s.companyId)) {
      next.set(s.companyId, {
        id: s.id,
        title: s.title,
        kind: s.kind,
        startsAt: s.startsAt.toISOString(),
      });
    }
  }

  const counts = await db
    .select({ companyId: schedules.companyId, n: count() })
    .from(schedules)
    .where(
      and(
        eq(schedules.userId, userId),
        eq(schedules.status, "pending"),
        inArray(schedules.companyId, companyIds),
      ),
    )
    .groupBy(schedules.companyId);
  for (const c of counts) {
    if (c.companyId) pending.set(c.companyId, Number(c.n));
  }
  return { next, pending };
}

function toListItem(
  row: CompanyRow,
  summary: Awaited<ReturnType<typeof loadScheduleSummary>>,
): CompanyListItem {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    recruitUrl: row.recruitUrl,
    jobDescriptionStatus: row.jobDescriptionStatus,
    nextSchedule: summary.next.get(row.id) ?? null,
    pendingCount: summary.pending.get(row.id) ?? 0,
  };
}

async function findOwnCompany(db: Db, userId: string, id: unknown) {
  if (!isUuid(id)) return undefined;
  const [row] = await db
    .select()
    .from(companies)
    .where(and(eq(companies.id, id), eq(companies.userId, userId)))
    .limit(1);
  return row;
}

/**
 * 採用ページから募集要項を取り直して保存する。取れなければ状態を failed にする
 * （前に手入力・取得した本文は消さずに残す）
 */
async function refreshJobDescription(db: Db, row: CompanyRow): Promise<CompanyRow> {
  if (!row.recruitUrl) return row;
  const result = await fetchJobDescription(row.recruitUrl);
  if (!result.ok) {
    console.warn("募集要項を読み取れませんでした", { companyId: row.id, reason: result.reason });
  }
  const [updated] = await db
    .update(companies)
    .set(
      result.ok
        ? {
            jobDescription: result.text,
            jobDescriptionStatus: "fetched",
            jobDescriptionFetchedAt: new Date(),
          }
        : { jobDescriptionStatus: "failed" },
    )
    .where(eq(companies.id, row.id))
    .returning();
  return updated ?? row;
}

/** 企業の詳細（募集要項・関連メール・予定） */
export async function loadCompanyDetail(
  db: Db,
  userId: string,
  row: CompanyRow,
): Promise<CompanyDetail> {
  const summary = await loadScheduleSummary(db, userId, [row.id]);
  const relatedEmails = await db
    .select({
      id: emails.id,
      subject: emails.subject,
      fromName: emails.fromName,
      fromAddress: emails.fromAddress,
      receivedAt: emails.receivedAt,
      isRead: emails.isRead,
    })
    .from(emails)
    .where(and(eq(emails.userId, userId), eq(emails.companyId, row.id)))
    .orderBy(desc(emails.receivedAt))
    .limit(DETAIL_EMAIL_LIMIT);
  const companySchedules = await selectSchedules(
    db,
    userId,
    and(eq(schedules.companyId, row.id), ne(schedules.status, "dismissed")),
  );

  return {
    ...toListItem(row, summary),
    jobDescription: row.jobDescription,
    jobDescriptionFetchedAt: row.jobDescriptionFetchedAt?.toISOString() ?? null,
    emails: relatedEmails.map((e) => ({ ...e, receivedAt: e.receivedAt.toISOString() })),
    schedules: companySchedules.map(toScheduleItem),
  };
}

/** 企業リスト（次の予定が近い順） */
companiesRouter.get("/api/companies", requireAuth, async (req, res) => {
  const filter = parseStatusFilter(req.query.status);
  if (!filter.ok) {
    sendError(res, 400, "bad_request", filter.message);
    return;
  }
  const { db, userId } = res.locals;
  const rows = await db
    .select()
    .from(companies)
    .where(
      and(
        eq(companies.userId, userId),
        filter.value ? eq(companies.status, filter.value as CompanyStatus) : undefined,
      ),
    );
  const summary = await loadScheduleSummary(
    db,
    userId,
    rows.map((r) => r.id),
  );
  const items = sortCompanies(
    rows.map((row) => ({ ...toListItem(row, summary), createdAt: row.createdAt })),
  ).map(({ createdAt: _createdAt, ...item }) => item);

  const body: CompanyListResponse = { items };
  res.json(body);
});

/** 企業を追加 */
companiesRouter.post("/api/companies", requireAuth, async (req, res) => {
  const parsed = parseCompanyCreate(req.body);
  if (!parsed.ok) {
    sendError(res, 400, "bad_request", parsed.message);
    return;
  }
  const { db, userId } = res.locals;
  let row: CompanyRow;
  try {
    [row] = await db
      .insert(companies)
      .values({ userId, name: parsed.value.name, recruitUrl: parsed.value.recruitUrl })
      .returning();
  } catch (err) {
    if (isUniqueViolation(err)) {
      duplicateName(res);
      return;
    }
    throw err;
  }
  // AI が同じ企業名を見つけていたメール（企業なし）を、この企業に結びつける
  await linkGuessedEmails(db, userId, row);
  // URL があれば募集要項を取りに行く（docs/07-api.md）
  row = await refreshJobDescription(db, row);
  res.status(201).json(await loadCompanyDetail(db, userId, row));
});

/** 企業の詳細 */
companiesRouter.get("/api/companies/:id", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const row = await findOwnCompany(db, userId, req.params.id);
  if (!row) {
    companyNotFound(res);
    return;
  }
  res.json(await loadCompanyDetail(db, userId, row));
});

/** 選考状況・名前・URL の変更、募集要項の手入力 */
companiesRouter.patch("/api/companies/:id", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const id = req.params.id;
  if (!isUuid(id)) {
    companyNotFound(res);
    return;
  }
  const parsed = parseCompanyUpdate(req.body);
  if (!parsed.ok) {
    sendError(res, 400, "bad_request", parsed.message);
    return;
  }
  const { name, status, recruitUrl, jobDescription } = parsed.value;

  let updated: CompanyRow[];
  try {
    updated = await db
      .update(companies)
      .set({
        ...(name !== undefined ? { name } : {}),
        ...(status !== undefined ? { status } : {}),
        ...(recruitUrl !== undefined ? { recruitUrl } : {}),
        // 手入力すると状態は manual。消したら未取得に戻す
        ...(jobDescription !== undefined
          ? {
              jobDescription,
              jobDescriptionStatus:
                jobDescription === null ? ("none" as const) : ("manual" as const),
            }
          : {}),
      })
      .where(and(eq(companies.id, id), eq(companies.userId, userId)))
      .returning();
  } catch (err) {
    if (isUniqueViolation(err)) {
      duplicateName(res);
      return;
    }
    throw err;
  }
  if (updated.length === 0) {
    companyNotFound(res);
    return;
  }
  res.json(await loadCompanyDetail(db, userId, updated[0]));
});

/** 企業を削除。メール・予定は残り、企業とのつながりだけ外れる（外部キーの ON DELETE SET NULL） */
companiesRouter.delete("/api/companies/:id", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const id = req.params.id;
  if (!isUuid(id)) {
    companyNotFound(res);
    return;
  }
  const deleted = await db
    .delete(companies)
    .where(and(eq(companies.id, id), eq(companies.userId, userId)))
    .returning({ id: companies.id });
  if (deleted.length === 0) {
    companyNotFound(res);
    return;
  }
  res.status(204).end();
});

/** 募集要項を取り直す */
companiesRouter.post("/api/companies/:id/job-description/fetch", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const row = await findOwnCompany(db, userId, req.params.id);
  if (!row) {
    companyNotFound(res);
    return;
  }
  if (!row.recruitUrl) {
    sendError(res, 400, "bad_request", "採用ページの URL を登録してください");
    return;
  }
  res.json(await loadCompanyDetail(db, userId, await refreshJobDescription(db, row)));
});
