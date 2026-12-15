// Gmail の取り込みを DB とつなぐ部分。Cron Triggers（src/index.ts の scheduled）から呼ぶ。
import { env } from "cloudflare:workers";
import {
  accounts,
  and,
  companies,
  emails,
  eq,
  isNotNull,
  schedules,
  users,
  type Db,
} from "@job-hunt/db";
import { encryptToBytes } from "@job-hunt/shared";
import { BATCH_SIZE, analyzeEmails, type GenerateJson } from "../ai/analyze";
import { matchCompany } from "../ai/company-match";
import { generateJson } from "../ai/gemini";
import { DEFAULT_AI_LIMITS, decideAiAllowance, parseLimit, usageDay } from "../ai/usage";
import { addAiUsage, loadAiUsage } from "../ai/usage-db";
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

/**
 * AI の呼び出し。キー（AI_API_KEY）がなければ null を返し、仮ルールで判定する。
 * モデルは wrangler.jsonc の vars の GEMINI_MODEL で変えられる
 */
function aiGenerator(): GenerateJson | null {
  const apiKey = env.AI_API_KEY;
  if (!apiKey) return null;
  const model = env.GEMINI_MODEL || undefined;
  return (args) => generateJson({ apiKey, model, ...args });
}

export type UserSyncOutcome =
  | { status: "synced"; fetched: number; saved: number }
  | {
      status: "skipped";
      reason:
        "no_account" | "no_gmail_scope" | "reauth_required" | "ai_user_limit" | "ai_total_limit";
    };

/** AI の 1 日の上限（wrangler.jsonc の vars で変えられる） */
function aiLimits() {
  return {
    emailsPerUser: parseLimit(env.AI_DAILY_EMAILS_PER_USER, DEFAULT_AI_LIMITS.emailsPerUser),
    callsTotal: parseLimit(env.AI_DAILY_CALLS_TOTAL, DEFAULT_AI_LIMITS.callsTotal),
  };
}

/**
 * 1 人分の取り込み。Gmail の取得 → AI で判定・抽出 → 就活メールを暗号化して保存し、
 * 見つけた締切・選考日を「候補（pending）」として保存 → 取得位置を更新
 */
export async function syncUserEmails(db: Db, userId: string): Promise<UserSyncOutcome> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const account = user ? await findGoogleAccount(db, userId) : undefined;
  if (!user || !account) return { status: "skipped", reason: "no_account" };
  if (!grantedGoogleScopes(account.scope).gmail) {
    return { status: "skipped", reason: "no_gmail_scope" };
  }

  // AI の 1 日の上限に達していたら、今日は取り込まない（明日、続きから取り込む）
  const now = new Date();
  const day = usageDay(now);
  const generate = aiGenerator();
  let maxMessages = maxMessagesPerRun();
  if (generate) {
    const usage = await loadAiUsage(db, userId, day);
    const allowance = decideAiAllowance({
      limits: aiLimits(),
      userEmailsToday: usage.userEmails,
      totalCallsToday: usage.totalCalls,
      maxMessages,
    });
    if (!allowance.ok) {
      return {
        status: "skipped",
        reason: allowance.reason === "user_limit" ? "ai_user_limit" : "ai_total_limit",
      };
    }
    maxMessages = allowance.maxMessages;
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
  // AI が見つけた企業名を結びつけるため、登録済みの企業を先に読んでおく
  const ownCompanies = await db
    .select({ id: companies.id, name: companies.name })
    .from(companies)
    .where(eq(companies.userId, userId));
  const result = await syncMailbox({
    gmail: new GmailClient(accessToken),
    state: { historyId: user.gmailHistoryId, backfillBefore: user.gmailBackfillBefore },
    maxMessages,
    now,
    analyze: async (parsed) => {
      const results = await analyzeEmails(parsed, generate);
      // AI を使った分を数える（仮ルールのときは数えない）
      if (generate && parsed.length > 0) {
        await addAiUsage(db, userId, day, {
          calls: Math.ceil(parsed.length / BATCH_SIZE),
          emails: parsed.length,
        });
      }
      return results;
    },
    saveEmail: async (email, analysis) => {
      const encrypted = await encryptToBytes(key, email.body);
      const company = matchCompany(analysis.companyName, ownCompanies);
      const [inserted] = await db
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
          companyId: company?.id ?? null,
          // 結びつかなかったときだけ残す（画面の「この企業を追加」・あとで追加したときの結びつけに使う）
          companyNameGuess: company ? null : analysis.companyName,
        })
        // 同じメールは二重に保存しない（UNIQUE(user_id, gmail_message_id)）
        .onConflictDoNothing({ target: [emails.userId, emails.gmailMessageId] })
        .returning({ id: emails.id });

      // 新しく保存したメールのときだけ候補を作る（取り込み直しで候補が増えないように）
      if (inserted && analysis.schedules.length > 0) {
        await db.insert(schedules).values(
          analysis.schedules.map((s) => ({
            userId,
            companyId: company?.id ?? null,
            emailId: inserted.id,
            title: s.title,
            kind: s.kind,
            startsAt: s.startsAt,
            status: "pending" as const,
          })),
        );
      }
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
