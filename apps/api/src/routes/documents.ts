// 書類（文章）（docs/07-api.md「書類（文章）」）。どの API もログイン中のユーザーの書類だけを扱う。
import { Router, type Response } from "express";
import { and, asc, count, documents, eq, type Db } from "@job-hunt/db";
import type { DocumentItem, DocumentListResponse } from "@job-hunt/shared";
import { sendError } from "../errors";
import { requireAuth } from "../middleware/auth";
import { DOCUMENT_LIMIT, parseDocumentCreate, parseDocumentUpdate } from "./document-params";
import { isUuid } from "./validation";

export const documentsRouter = Router();

type DocumentRow = typeof documents.$inferSelect;

function toItem(row: DocumentRow): DocumentItem {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function documentNotFound(res: Response) {
  sendError(res, 404, "not_found", "書類が見つかりません");
}

function ownDocument(userId: string, id: unknown) {
  return isUuid(id) ? and(eq(documents.id, id), eq(documents.userId, userId)) : null;
}

async function countDocuments(db: Db, userId: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(documents).where(eq(documents.userId, userId));
  return row?.n ?? 0;
}

/** 書類の一覧（作った順） */
documentsRouter.get("/api/documents", requireAuth, async (_req, res) => {
  const { db, userId } = res.locals;
  const rows = await db
    .select()
    .from(documents)
    .where(eq(documents.userId, userId))
    .orderBy(asc(documents.createdAt), asc(documents.id));
  const body: DocumentListResponse = { items: rows.map(toItem) };
  res.json(body);
});

/** 項目を追加 */
documentsRouter.post("/api/documents", requireAuth, async (req, res) => {
  const parsed = parseDocumentCreate(req.body);
  if (!parsed.ok) {
    sendError(res, 400, "bad_request", parsed.message);
    return;
  }
  const { db, userId } = res.locals;
  if ((await countDocuments(db, userId)) >= DOCUMENT_LIMIT) {
    sendError(
      res,
      409,
      "too_many_documents",
      `項目は ${DOCUMENT_LIMIT} 個までです。使わない項目を削除してください`,
    );
    return;
  }
  const [row] = await db
    .insert(documents)
    .values({ userId, ...parsed.value })
    .returning();
  res.status(201).json(toItem(row));
});

/** 文章の保存・項目名の変更 */
documentsRouter.patch("/api/documents/:id", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const where = ownDocument(userId, req.params.id);
  if (!where) {
    documentNotFound(res);
    return;
  }
  const parsed = parseDocumentUpdate(req.body);
  if (!parsed.ok) {
    sendError(res, 400, "bad_request", parsed.message);
    return;
  }
  const [row] = await db.update(documents).set(parsed.value).where(where).returning();
  if (!row) {
    documentNotFound(res);
    return;
  }
  res.json(toItem(row));
});

/** 項目を削除 */
documentsRouter.delete("/api/documents/:id", requireAuth, async (req, res) => {
  const { db, userId } = res.locals;
  const where = ownDocument(userId, req.params.id);
  const deleted = where
    ? await db.delete(documents).where(where).returning({ id: documents.id })
    : [];
  if (deleted.length === 0) {
    documentNotFound(res);
    return;
  }
  res.status(204).end();
});
