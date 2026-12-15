// AI の利用量の読み書き（DB とつなぐ部分）
import { aiUsage, and, eq, sql, type Db } from "@job-hunt/db";

/** 今日のそのユーザーのメール数と、全員の呼び出し回数 */
export async function loadAiUsage(
  db: Db,
  userId: string,
  day: string,
): Promise<{ userEmails: number; totalCalls: number }> {
  const [[mine], [total]] = await Promise.all([
    db
      .select({ emails: aiUsage.emails })
      .from(aiUsage)
      .where(and(eq(aiUsage.userId, userId), eq(aiUsage.day, day)))
      .limit(1),
    db
      .select({ calls: sql<number>`coalesce(sum(${aiUsage.calls}), 0)::int` })
      .from(aiUsage)
      .where(eq(aiUsage.day, day)),
  ]);
  return { userEmails: mine?.emails ?? 0, totalCalls: total?.calls ?? 0 };
}

/** 使った分を足す（その日の行がなければ作る） */
export async function addAiUsage(
  db: Db,
  userId: string,
  day: string,
  used: { calls: number; emails: number },
): Promise<void> {
  await db
    .insert(aiUsage)
    .values({ userId, day, calls: used.calls, emails: used.emails })
    .onConflictDoUpdate({
      target: [aiUsage.userId, aiUsage.day],
      set: {
        calls: sql`${aiUsage.calls} + ${used.calls}`,
        emails: sql`${aiUsage.emails} + ${used.emails}`,
      },
    });
}
