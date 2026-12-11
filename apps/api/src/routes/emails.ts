// メール（docs/07-api.md「メール」）。どの API もログイン中のユーザーのメールだけを扱う。
import { Router, type Response } from "express";
import { and, companies, desc, emails, eq, lt, or, schedules, asc, type Db } from "@job-hunt/db";
import {
  DecryptError,
  decryptFromBytes,
  type EmailDetail,
  type EmailListItem,
  type EmailListResponse,
} from "@job-hunt/shared";
import { getEncryptionKey } from "../encryption-key";
import { sendError } from "../errors";
import { requireAuth } from "../middleware/auth";
import { encodeCursor, isUuid, parseEmailListQuery, parseEmailUpdate } from "./email-params";

export const emailsRouter = Router();

/** 一覧・詳細で共通に読む列（本文は一覧では読まない） */
const listColumns = {
  id: emails.id,
  subject: emails.subject,
  fromName: emails.fromName,
  fromAddress: emails.fromAddress,
  receivedAt: emails.receivedAt,
  isRead: emails.isRead,
  companyId: companies.id,
  companyName: companies.name,
};

type ListRow = {
  id: string;
  subject: string;
  fromName: string | null;
  fromAddress: string;
  receivedAt: Date;
  isRead: boolean;
  companyId: string | null;
  companyName: string | null;
};

function toListItem(row: ListRow): EmailListItem {
  return {
    id: row.id,
    subject: row.subject,
    fromName: row.fromName,
    fromAddress: row.fromAddress,
    receivedAt: row.receivedAt.toISOString(),
    isRead: row.isRead,
    company: row.companyId && row.companyName ? { id: row.companyId, name: row.companyName } : null,
  };
}

/** 自分のメールを 1 件読む（企業名つき）。ない・他人のものなら undefined */
async function findOwnEmail(db: Db, userId: string, id: string) {
  const [row] = await db
    .select({ ...listColumns, bodyEncrypted: emails.bodyEncrypted, bodyIv: emails.bodyIv })
    .from(emails)
    // 企業も同じユーザーのものだけをつなぐ（念のため）
    .leftJoin(companies, and(eq(companies.id, emails.companyId), eq(companies.userId, userId)))
    .where(and(eq(emails.id, id), eq(emails.userId, userId)))
    .limit(1);
  return row;
}

function emailNotFound(res: Response) {
  sendError(res, 404, "not_found", "メールが見つかりません");
}

/** 受信箱の一覧（新しい順） */
emailsRouter.get("/api/emails", requireAuth, async (req, res) => {
  const parsed = parseEmailListQuery(req.query);
  if (!parsed.ok) {
    sendError(res, 400, "bad_request", parsed.message);
    return;
  }
  const { limit, cursor, companyId, unreadOnly } = parsed.value;
  const { db, userId } = res.locals;

  const rows = await db
    .select(listColumns)
    .from(emails)
    .leftJoin(companies, and(eq(companies.id, emails.companyId), eq(companies.userId, userId)))
    .where(
      and(
        eq(emails.userId, userId),
        companyId ? eq(emails.companyId, companyId) : undefined,
        unreadOnly ? eq(emails.isRead, false) : undefined,
        // 前のページの最後より古いもの（受信日時が同じなら ID で順番を決める）
        cursor
          ? or(
              lt(emails.receivedAt, cursor.receivedAt),
              and(eq(emails.receivedAt, cursor.receivedAt), lt(emails.id, cursor.id)),
            )
          : undefined,
      ),
    )
    .orderBy(desc(emails.receivedAt), desc(emails.id))
    // 1 件多く読んで、続きがあるかを確かめる
    .limit(limit + 1);

  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const body: EmailListResponse = {
    items: page.map(toListItem),
    nextCursor:
      rows.length > limit && last
        ? encodeCursor({ receivedAt: last.receivedAt, id: last.id })
        : null,
  };
  res.json(body);
});

/** 本文を開く。開いたら既読にする */
emailsRouter.get("/api/emails/:id", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const id = req.params.id;
  if (!isUuid(id)) {
    emailNotFound(res);
    return;
  }
  const row = await findOwnEmail(db, userId, id);
  if (!row) {
    emailNotFound(res);
    return;
  }

  let text: string;
  try {
    text = await decryptFromBytes(await getEncryptionKey(), {
      data: row.bodyEncrypted,
      iv: row.bodyIv,
    });
  } catch (err) {
    if (!(err instanceof DecryptError)) throw err;
    // 鍵を変えた・データが壊れた。中身はログに出さない
    console.error("メール本文を復号できませんでした", { emailId: id });
    sendError(res, 500, "decrypt_failed", "メール本文を読み込めませんでした");
    return;
  }

  if (!row.isRead) {
    await db
      .update(emails)
      .set({ isRead: true })
      .where(and(eq(emails.id, id), eq(emails.userId, userId)));
  }

  const found = await db
    .select({
      id: schedules.id,
      title: schedules.title,
      kind: schedules.kind,
      startsAt: schedules.startsAt,
      status: schedules.status,
    })
    .from(schedules)
    .where(and(eq(schedules.emailId, id), eq(schedules.userId, userId)))
    .orderBy(asc(schedules.startsAt));

  const body: EmailDetail = {
    ...toListItem({ ...row, isRead: true }),
    body: text,
    schedules: found.map((s) => ({ ...s, startsAt: s.startsAt.toISOString() })),
  };
  res.json(body);
});

/** 既読の切り替え・企業の付け直し */
emailsRouter.patch("/api/emails/:id", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const id = req.params.id;
  if (!isUuid(id)) {
    emailNotFound(res);
    return;
  }
  const parsed = parseEmailUpdate(req.body);
  if (!parsed.ok) {
    sendError(res, 400, "bad_request", parsed.message);
    return;
  }
  const { isRead, companyId } = parsed.value;

  // 付け直す企業も自分のものか確かめる（他人の企業 ID は「ない」として扱う）
  if (companyId) {
    const [company] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(and(eq(companies.id, companyId), eq(companies.userId, userId)))
      .limit(1);
    if (!company) {
      sendError(res, 400, "bad_request", "企業が見つかりません");
      return;
    }
  }

  const updated = await db
    .update(emails)
    .set({
      ...(isRead !== undefined ? { isRead } : {}),
      ...(companyId !== undefined ? { companyId } : {}),
    })
    .where(and(eq(emails.id, id), eq(emails.userId, userId)))
    .returning({ id: emails.id });
  if (updated.length === 0) {
    emailNotFound(res);
    return;
  }

  const row = await findOwnEmail(db, userId, id);
  if (!row) {
    emailNotFound(res);
    return;
  }
  res.json(toListItem(row));
});
