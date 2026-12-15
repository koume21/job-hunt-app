// Google のアクセストークンの更新（自前実装。docs/07-api.md「認証・認可」）
// アクセストークンは 1 時間ほどで切れるので、切れていたら（切れかけていたら）リフレッシュトークンで取り直す。
// DB・Cloudflare には依存しない（テストしやすくするため）。DB への保存は呼び出す側で行う。
import { decryptFromText, encryptToText } from "@job-hunt/shared";

export const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
export const GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export const CALENDAR_EVENTS_SCOPE = "https://www.googleapis.com/auth/calendar.events";

/** 期限の何秒前から「切れかけ」とみなして更新するか（通信中に切れるのを防ぐ） */
const EXPIRY_MARGIN_SECONDS = 60;

/** accounts テーブルに保存しているトークン（access_token・refresh_token は暗号化済み） */
export interface StoredGoogleTokens {
  accessToken: string | null;
  refreshToken: string | null;
  /** アクセストークンの有効期限（UNIX 秒） */
  expiresAt: number | null;
  scope: string | null;
}

export interface GoogleClientConfig {
  clientId: string;
  clientSecret: string;
}

/**
 * ユーザーにもう一度ログイン（連携）してもらう必要がある。
 * リフレッシュトークンがない、または取り消された・期限切れ（invalid_grant）のとき。
 * 設定画面では「連携切れ」として表示する。
 */
export class GoogleReauthRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleReauthRequiredError";
  }
}

/** Google 側の一時的な失敗（通信エラー・5xx など）。時間をおけば直る可能性がある */
export class GoogleTokenRefreshError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleTokenRefreshError";
  }
}

export type FreshAccessToken =
  | { accessToken: string; refreshed: false }
  | {
      accessToken: string;
      refreshed: true;
      /** DB に保存し直す値（access_token は暗号化済み） */
      update: { accessToken: string; expiresAt: number; scope: string | null };
    };

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

/**
 * 使えるアクセストークンを返す。期限内ならそのまま、切れていればリフレッシュトークンで更新する。
 * @throws GoogleReauthRequiredError もう一度連携してもらう必要がある
 * @throws GoogleTokenRefreshError 一時的に更新できなかった
 */
export async function getFreshAccessToken(options: {
  tokens: StoredGoogleTokens;
  key: CryptoKey;
  client: GoogleClientConfig;
  /** 今の時刻（ミリ秒）。テストで差し替える */
  now?: number;
  /** テストで差し替える */
  fetchFn?: typeof fetch;
}): Promise<FreshAccessToken> {
  const { tokens, key, client, now = Date.now(), fetchFn = fetch } = options;
  const nowSeconds = Math.floor(now / 1000);

  if (
    tokens.accessToken &&
    tokens.expiresAt !== null &&
    tokens.expiresAt - EXPIRY_MARGIN_SECONDS > nowSeconds
  ) {
    return { accessToken: await decryptFromText(key, tokens.accessToken), refreshed: false };
  }

  if (!tokens.refreshToken) {
    throw new GoogleReauthRequiredError("リフレッシュトークンがありません");
  }
  const refreshToken = await decryptFromText(key, tokens.refreshToken);

  let res: Response;
  try {
    res = await fetchFn(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: client.clientId,
        client_secret: client.clientSecret,
      }),
    });
  } catch (err) {
    throw new GoogleTokenRefreshError(`Google に接続できませんでした: ${String(err)}`);
  }

  let body: GoogleTokenResponse;
  try {
    body = (await res.json()) as GoogleTokenResponse;
  } catch {
    body = {};
  }

  if (!res.ok) {
    // invalid_grant：ユーザーが連携を解除した・パスワードを変えた・テストモードで 7 日たった など
    if (body.error === "invalid_grant") {
      throw new GoogleReauthRequiredError(
        `リフレッシュトークンが使えなくなりました: ${body.error_description ?? body.error}`,
      );
    }
    throw new GoogleTokenRefreshError(
      `アクセストークンを更新できませんでした（${res.status} ${body.error ?? ""}）`,
    );
  }

  if (!body.access_token || typeof body.expires_in !== "number") {
    throw new GoogleTokenRefreshError("Google の応答にアクセストークンがありません");
  }

  return {
    accessToken: body.access_token,
    refreshed: true,
    update: {
      accessToken: await encryptToText(key, body.access_token),
      expiresAt: nowSeconds + body.expires_in,
      scope: body.scope ?? tokens.scope,
    },
  };
}

/** 許可された権限（scope）に、Gmail 読み取り・カレンダーの予定作成が含まれるか */
export function grantedGoogleScopes(scope: string | null) {
  const scopes = new Set((scope ?? "").split(" ").filter(Boolean));
  return {
    gmail: scopes.has(GMAIL_READONLY_SCOPE),
    calendar: scopes.has(CALENDAR_EVENTS_SCOPE),
  };
}

export const GOOGLE_REVOKE_ENDPOINT = "https://oauth2.googleapis.com/revoke";

/**
 * Google にトークンの無効化を頼む（連携の解除・アカウント削除）。
 * リフレッシュトークンを無効にすると、そこから作ったアクセストークンも使えなくなる。
 * すでに無効（400 invalid_token）なら成功とみなす。失敗しても例外にせず false を返す（解除・削除は続ける）
 */
export async function revokeGoogleToken(
  token: string,
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): Promise<boolean> {
  try {
    const res = await fetchFn(GOOGLE_REVOKE_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return true;
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return res.status === 400 && body.error === "invalid_token";
  } catch {
    return false;
  }
}
