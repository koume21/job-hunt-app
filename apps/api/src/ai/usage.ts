// AI の利用量の上限（費用を抑えるため。F8）。DB・Cloudflare には依存しない。
// 上限に達したら、その日はそのユーザーの取り込みを止め、次の日に続きから取り込む
// （仮ルールに切り替えると、締切・選考日を見つけないまま保存してしまうため）

export interface AiLimits {
  /** 1 人が 1 日（日本時間）に AI に送れるメールの数 */
  emailsPerUser: number;
  /** 全員あわせて 1 日に AI を呼べる回数 */
  callsTotal: number;
}

export const DEFAULT_AI_LIMITS: AiLimits = { emailsPerUser: 300, callsTotal: 1000 };

export type AiAllowance =
  | { ok: true; /** この回に読んでよいメールの数 */ maxMessages: number }
  | { ok: false; reason: "user_limit" | "total_limit" };

/** 今日の利用量から、この回に AI に送ってよいメールの数を決める */
export function decideAiAllowance(options: {
  limits: AiLimits;
  userEmailsToday: number;
  totalCallsToday: number;
  /** もともとの 1 回の上限（GMAIL_SYNC_MAX_MESSAGES） */
  maxMessages: number;
}): AiAllowance {
  const { limits, userEmailsToday, totalCallsToday, maxMessages } = options;
  if (totalCallsToday >= limits.callsTotal) return { ok: false, reason: "total_limit" };
  const remaining = limits.emailsPerUser - userEmailsToday;
  if (remaining <= 0) return { ok: false, reason: "user_limit" };
  return { ok: true, maxMessages: Math.min(maxMessages, remaining) };
}

/** 環境変数の数字を読む。正の整数でなければ初期値 */
export function parseLimit(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

const jstDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 利用量を数える日（日本時間の YYYY-MM-DD） */
export function usageDay(now: Date): string {
  return jstDay.format(now);
}
