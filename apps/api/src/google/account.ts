// accounts テーブルの Google のトークンを読み、必要なら更新して保存する（DB とつなぐ部分）
import { env } from "cloudflare:workers";
import { accounts, and, eq, type Db } from "@job-hunt/db";
import type { GoogleConnectionStatus } from "@job-hunt/shared";
import { getEncryptionKey } from "../encryption-key";
import {
  GoogleReauthRequiredError,
  GoogleTokenRefreshError,
  getFreshAccessToken,
  grantedGoogleScopes,
} from "./token";

/** ユーザーの Google 連携（accounts の行）を取る。なければ undefined */
export async function findGoogleAccount(db: Db, userId: string) {
  const [account] = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.provider, "google")))
    .limit(1);
  return account;
}

/**
 * 使えるアクセストークンを返す。切れていれば更新して、新しいトークンを DB に保存する。
 * Gmail・カレンダーを呼ぶ前（F3 以降）に使う。
 * @throws GoogleReauthRequiredError / GoogleTokenRefreshError（token.ts）
 */
export async function getGoogleAccessToken(
  db: Db,
  account: NonNullable<Awaited<ReturnType<typeof findGoogleAccount>>>,
): Promise<string> {
  const result = await getFreshAccessToken({
    tokens: {
      accessToken: account.access_token,
      refreshToken: account.refresh_token,
      expiresAt: account.expires_at,
      scope: account.scope,
    },
    key: await getEncryptionKey(),
    client: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
  });
  if (result.refreshed) {
    await db
      .update(accounts)
      .set({
        access_token: result.update.accessToken,
        expires_at: result.update.expiresAt,
        scope: result.update.scope,
      })
      .where(eq(accounts.id, account.id));
  }
  return result.accessToken;
}

/**
 * 設定画面に出す Google 連携の状態。アクセストークンが切れていれば、ここで更新も試す
 * （F2 の完了条件「アクセストークンが切れても自動で更新される」）。
 */
export async function getGoogleConnection(
  db: Db,
  userId: string,
): Promise<{ status: GoogleConnectionStatus; gmail: boolean; calendar: boolean }> {
  const account = await findGoogleAccount(db, userId);
  // 連携していない・設定画面で解除した（トークンを消してある）
  if (!account || (!account.refresh_token && !account.access_token)) {
    return { status: "disconnected", gmail: false, calendar: false };
  }
  const granted = grantedGoogleScopes(account.scope);
  try {
    await getGoogleAccessToken(db, account);
    return { status: "connected", ...granted };
  } catch (err) {
    if (err instanceof GoogleReauthRequiredError) {
      return { status: "expired", ...granted };
    }
    if (err instanceof GoogleTokenRefreshError) {
      console.warn("Google のトークンを更新できませんでした", err.message);
      return { status: "unavailable", ...granted };
    }
    throw err;
  }
}
