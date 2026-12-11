import type { RequestHandler } from "express";
import { and, eq, gt, sessions } from "@job-hunt/db";
import { APP_HOST_HEADER } from "@job-hunt/shared";
import { sendError } from "../errors";

/**
 * Auth.js のセッション Cookie の名前。
 * HTTPS（本番）では __Secure- が付き、http://localhost（開発）では付かない。
 */
export const SESSION_COOKIE_NAMES = ["__Secure-authjs.session-token", "authjs.session-token"];

/** Cookie ヘッダーから値を取り出す（名前 → 値） */
export function parseCookies(header: string | undefined): Map<string, string> {
  const cookies = new Map<string, string>();
  for (const part of (header ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    if (!name || cookies.has(name)) continue;
    try {
      cookies.set(name, decodeURIComponent(raw));
    } catch {
      cookies.set(name, raw);
    }
  }
  return cookies;
}

/**
 * ログインを必須にする（docs/07-api.md「認証・認可」）。
 * Auth.js が sessions テーブルに書いたセッションを、Cookie のトークンで引く。
 * 期限内なら res.locals.userId にユーザー ID を入れ、なければ 401。
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const cookies = parseCookies(req.headers.cookie);
  const token = SESSION_COOKIE_NAMES.map((name) => cookies.get(name)).find(Boolean);
  if (!token) {
    sendError(res, 401, "unauthorized", "ログインしてください");
    return;
  }

  const [session] = await res.locals.db
    .select({ userId: sessions.userId })
    .from(sessions)
    .where(and(eq(sessions.sessionToken, token), gt(sessions.expires, new Date())))
    .limit(1);
  if (!session) {
    sendError(res, 401, "unauthorized", "ログインの期限が切れました。もう一度ログインしてください");
    return;
  }

  res.locals.userId = session.userId;
  next();
};

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Origin ヘッダーのホストが Host と同じか（Origin がない・"null"・壊れているときは false） */
export function isSameOrigin(origin: string | undefined, host: string | undefined): boolean {
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * CSRF 対策（docs/07-api.md）。データを変える POST・PATCH・DELETE は、
 * Origin ヘッダーが自分のドメイン（ブラウザが開いているホスト）のときだけ通す。
 * ホストは Next.js が付ける APP_HOST_HEADER を使い、なければ Host を使う。
 */
export const checkOrigin: RequestHandler = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  const origin = req.headers.origin;
  const appHost = req.headers[APP_HOST_HEADER];
  const host = typeof appHost === "string" && appHost ? appHost : req.headers.host;
  if (!isSameOrigin(origin, host)) {
    sendError(res, 403, "forbidden", "このリクエストは受け付けられません");
    return;
  }
  next();
};
