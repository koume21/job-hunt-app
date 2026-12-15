// Google との連携の解除（DB とつなぐ部分）。トークンを Google で無効にしてから、保存しているトークンを消す。
// accounts の行は残す（もう一度ログインすると、同じアカウントに新しいトークンが入り、連携し直せる）
import { accounts, eq, type Db } from "@job-hunt/db";
import { decryptFromText } from "@job-hunt/shared";
import { getEncryptionKey } from "../encryption-key";
import { findGoogleAccount } from "./account";
import { revokeGoogleToken } from "./token";

/** 連携を解除する。Google での無効化ができたかを返す（できなくても DB のトークンは消す） */
export async function disconnectGoogle(db: Db, userId: string): Promise<{ revoked: boolean }> {
  const account = await findGoogleAccount(db, userId);
  if (!account) return { revoked: true };

  let revoked = true;
  const stored = account.refresh_token ?? account.access_token;
  if (stored) {
    try {
      const token = await decryptFromText(await getEncryptionKey(), stored);
      revoked = await revokeGoogleToken(token);
    } catch (err) {
      console.warn("Google のトークンを復号できませんでした", String(err));
      revoked = false;
    }
  }
  if (!revoked) console.warn("Google でのトークンの無効化に失敗しました", { userId });

  await db
    .update(accounts)
    .set({
      access_token: null,
      refresh_token: null,
      id_token: null,
      expires_at: null,
      scope: null,
    })
    .where(eq(accounts.id, account.id));
  return { revoked };
}
