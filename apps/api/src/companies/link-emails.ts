// 企業を追加したとき、AI が見つけた企業名（emails.company_name_guess）が同じで
// まだ企業が付いていないメールと、その候補・予定をその企業に結びつける（F5）。
import { and, emails, eq, inArray, isNotNull, isNull, schedules, type Db } from "@job-hunt/db";
import { companyKey } from "../ai/company-match";

/** 結びつけたメールの数を返す */
export async function linkGuessedEmails(
  db: Db,
  userId: string,
  company: { id: string; name: string },
): Promise<number> {
  const key = companyKey(company.name);
  if (!key) return 0;
  const candidates = await db
    .select({ id: emails.id, guess: emails.companyNameGuess })
    .from(emails)
    .where(
      and(eq(emails.userId, userId), isNull(emails.companyId), isNotNull(emails.companyNameGuess)),
    );
  const ids = candidates.filter((e) => e.guess && companyKey(e.guess) === key).map((e) => e.id);
  if (ids.length === 0) return 0;

  await db
    .update(emails)
    .set({ companyId: company.id, companyNameGuess: null })
    .where(and(eq(emails.userId, userId), inArray(emails.id, ids)));
  await db
    .update(schedules)
    .set({ companyId: company.id })
    .where(
      and(
        eq(schedules.userId, userId),
        isNull(schedules.companyId),
        inArray(schedules.emailId, ids),
      ),
    );
  return ids.length;
}
