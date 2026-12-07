// Google から受け取ったトークンを、DB に保存する前に暗号化する（docs/05-architecture.md「セキュリティ」）
import type { Account } from "next-auth";
import { encryptToText } from "@job-hunt/shared";

/**
 * Auth.js の Account のうち、DB に保存するトークンを暗号化した形にする。
 * - access_token・refresh_token：AES-GCM で暗号化（api の google/token.ts が復号して使う）
 * - id_token：アプリでは使わないので保存しない（個人情報を持たないため）
 */
export async function encryptAccountTokens<T extends Account>(
  account: T,
  key: CryptoKey,
): Promise<T> {
  return {
    ...account,
    access_token: account.access_token ? await encryptToText(key, account.access_token) : undefined,
    refresh_token: account.refresh_token
      ? await encryptToText(key, account.refresh_token)
      : undefined,
    id_token: undefined,
  };
}
