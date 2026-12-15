// /api/emails のクエリ・本文の読み取り（DB に依存しないのでテストしやすい）。
import type { EmailUpdateRequest } from "@job-hunt/shared";

export const DEFAULT_LIMIT = 30;
export const MAX_LIMIT = 100;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** uuid の形か（形が違う ID を DB に渡すと PostgreSQL がエラーにするため、先に弾く） */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/** 一覧に出す本文の冒頭の文字数 */
export const PREVIEW_LENGTH = 80;

/** 本文の冒頭（一覧用）。改行・連続する空白は 1 つの空白にまとめる */
export function makePreview(body: string): string {
  const text = body.replace(/\s+/g, " ").trim();
  const chars = Array.from(text); // 絵文字などを途中で切らないよう、文字単位で数える
  return chars.length > PREVIEW_LENGTH ? `${chars.slice(0, PREVIEW_LENGTH).join("")}…` : text;
}

/** 一覧の続きの位置。新しい順に並べたときの、前のページの最後のメール */
export interface EmailCursor {
  receivedAt: Date;
  id: string;
}

/** cursor を文字列にする（中身は気にせず、そのまま ?cursor= に渡してもらう） */
export function encodeCursor(cursor: EmailCursor): string {
  return btoa(`${cursor.receivedAt.toISOString()}|${cursor.id}`)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** encodeCursor の逆。形がおかしければ null */
export function decodeCursor(value: string): EmailCursor | null {
  try {
    const text = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
    const [iso, id, ...rest] = text.split("|");
    const receivedAt = new Date(iso);
    if (rest.length > 0 || !isUuid(id) || Number.isNaN(receivedAt.getTime())) return null;
    return { receivedAt, id };
  } catch {
    return null;
  }
}

export interface EmailListQuery {
  limit: number;
  cursor: EmailCursor | null;
  companyId: string | null;
  unreadOnly: boolean;
}

type QueryValue = string | string[] | undefined | unknown;

/** 1 つだけの値を取り出す（?a=1&a=2 のように 2 回あれば、おかしい値として扱う） */
function single(value: QueryValue): string | undefined | null {
  if (value === undefined) return undefined;
  return typeof value === "string" ? value : null;
}

/** GET /api/emails のクエリを読む。おかしい値があればエラーの説明を返す */
export function parseEmailListQuery(
  query: Record<string, QueryValue>,
): { ok: true; value: EmailListQuery } | { ok: false; message: string } {
  const limitText = single(query.limit);
  const cursorText = single(query.cursor);
  const companyId = single(query.companyId);
  const unread = single(query.unread);

  let limit = DEFAULT_LIMIT;
  if (limitText !== undefined) {
    const n = Number(limitText);
    if (limitText === null || !Number.isInteger(n) || n < 1 || n > MAX_LIMIT) {
      return { ok: false, message: `limit は 1〜${MAX_LIMIT} の整数にしてください` };
    }
    limit = n;
  }

  let cursor: EmailCursor | null = null;
  if (cursorText !== undefined) {
    cursor = cursorText === null ? null : decodeCursor(cursorText);
    if (!cursor) return { ok: false, message: "cursor の形式が正しくありません" };
  }

  if (companyId !== undefined && !isUuid(companyId)) {
    return { ok: false, message: "companyId の形式が正しくありません" };
  }

  if (unread !== undefined && unread !== "true" && unread !== "false") {
    return { ok: false, message: "unread は true か false にしてください" };
  }

  return {
    ok: true,
    value: { limit, cursor, companyId: companyId ?? null, unreadOnly: unread === "true" },
  };
}

/** PATCH /api/emails/:id の本文を読む。知らない項目は無視する */
export function parseEmailUpdate(
  body: unknown,
): { ok: true; value: EmailUpdateRequest } | { ok: false; message: string } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, message: "JSON のオブジェクトで送ってください" };
  }
  const input = body as Record<string, unknown>;
  const value: EmailUpdateRequest = {};

  if ("isRead" in input) {
    if (typeof input.isRead !== "boolean") {
      return { ok: false, message: "isRead は true か false にしてください" };
    }
    value.isRead = input.isRead;
  }
  if ("companyId" in input) {
    if (input.companyId !== null && !isUuid(input.companyId)) {
      return { ok: false, message: "companyId の形式が正しくありません" };
    }
    value.companyId = input.companyId;
  }
  if (value.isRead === undefined && value.companyId === undefined) {
    return { ok: false, message: "isRead か companyId を送ってください" };
  }
  return { ok: true, value };
}
