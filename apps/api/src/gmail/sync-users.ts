// Gmail の取り込みを DB とつなぐ部分。Cron Triggers（src/index.ts の scheduled）から呼ぶ。
import { env } from "cloudflare:workers";
import { accounts, and, emails, eq, isNotNull, users, type Db } from "@job-hunt/db";
import { encryptToBytes } from "@job-hunt/shared";
import { getEncryptionKey } from "../encryption-key";
import { findGoogleAccount, getGoogleAccessToken } from "../google/account";
import { GoogleReauthRequiredError, grantedGoogleScopes } from "../google/token";
import { GmailClient } from "./client";
import { syncMailbox } from "./sync";

/**
 * 1 回の起動で 1 人あたり読むメールの上限（wrangler.jsonc の vars で変えられる）。
 * Workers は 1 回の起動での外部への通信回数に上限がある（無料プラン 50 回）。
 * Gmail はメール 1 通ごとに 1 回通信するので、上限に収まるよう控えめにしておき、残りは次の回に回す。
 */
const DEFAULT_MAX_MESSAGES = 30;

function maxMessagesPerRun(): number {
  const value = Number(env.GMAIL_SYNC_MAX_MESSAGES);
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_MAX_MESSAGES;
}

export type UserSyncOutcome =
  | { status: "synced"; fetched: number; saved: number }
  | { status: "skipped"; reason: "no_account" | "no_gmail_scope" | "reauth_required" };

/** 1 人分の取り込み。Gmail の取得 → 就活メールを暗号化して保存 → 取得位置を更新 */
export async function syncUserEmails(db: Db, userId: string): Promise<UserSyncOutcome> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const account = user ? await findGoogleAccount(db, userId) : undefined;
  if (!user || !account) return { status: "skipped", reason: "no_account" };
  if (!grantedGoogleScopes(account.scope).gmail) {
    return { status: "skipped", reason: "no_gmail_scope" };
  }

  let accessToken: string;
  try {
    accessToken = await getGoogleAccessToken(db, account);
  } catch (err) {
    // 連携切れ。設定画面に「連携切れ」と出るので、ここでは飛ばすだけ
    if (err instanceof GoogleReauthRequiredError) {
      return { status: "skipped", reason: "reauth_required" };
    }
    throw err;
  }

  const key = await getEncryptionKey();
  const now = new Date();
  const result = await syncMailbox({
    gmail: new GmailClient(accessToken),
    state: { historyId: user.gmailHistoryId, backfillBefore: user.gmailBackfillBefore },
    maxMessages: maxMessagesPerRun(),
    now,
    saveEmail: async (email) => {
      const encrypted = await encryptToBytes(key, email.body);
      await db
        .insert(emails)
        .values({
          userId,
          gmailMessageId: email.gmailMessageId,
          subject: email.subject,
          fromName: email.fromName,
          fromAddress: email.fromAddress,
          receivedAt: email.receivedAt,
          bodyEncrypted: encrypted.data,
          bodyIv: encrypted.iv,
        })
        // 同じメールは二重に保存しない（UNIQUE(user_id, gmail_message_id)）
        .onConflictDoNothing({ target: [emails.userId, emails.gmailMessageId] });
    },
  });

  await db
    .update(users)
    .set({
      gmailHistoryId: result.historyId,
      gmailBackfillBefore: result.backfillBefore,
      lastSyncedAt: now,
    })
    .where(eq(users.id, userId));

  return { status: "synced", fetched: result.fetched, saved: result.saved };
}

/** Google 連携のある全ユーザーを順番に取り込む。1 人が失敗しても、ほかのユーザーは続ける */
export async function syncAllUsersEmails(db: Db): Promise<void> {
  const targets = await db
    .select({ userId: accounts.userId })
    .from(accounts)
    .where(and(eq(accounts.provider, "google"), isNotNull(accounts.refresh_token)));

  let failed = 0;
  for (const { userId } of targets) {
    try {
      const outcome = await syncUserEmails(db, userId);
      // ログにメールの中身・アドレスは出さない（ユーザー ID と件数だけ）
      console.log("gmail sync", { userId, ...outcome });
    } catch (err) {
      failed++;
      console.error("gmail sync failed", { userId, error: String(err) });
    }
  }
  console.log("gmail sync done", { users: targets.length, failed });
}
