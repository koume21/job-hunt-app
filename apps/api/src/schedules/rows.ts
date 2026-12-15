// schedules を企業名・元のメールの件名と一緒に読む（企業 API・予定 API・ホームで共通）
import { and, asc, companies, emails, eq, schedules, type Db, type SQL } from "@job-hunt/db";
import type { ScheduleItem } from "@job-hunt/shared";

const scheduleColumns = {
  id: schedules.id,
  title: schedules.title,
  kind: schedules.kind,
  startsAt: schedules.startsAt,
  status: schedules.status,
  googleEventId: schedules.googleEventId,
  companyId: companies.id,
  companyName: companies.name,
  emailId: emails.id,
  emailSubject: emails.subject,
  companyNameGuess: emails.companyNameGuess,
};

export type ScheduleRow = {
  id: string;
  title: string;
  kind: ScheduleItem["kind"];
  startsAt: Date;
  status: ScheduleItem["status"];
  googleEventId: string | null;
  companyId: string | null;
  companyName: string | null;
  emailId: string | null;
  emailSubject: string | null;
  companyNameGuess: string | null;
};

export function toScheduleItem(row: ScheduleRow): ScheduleItem {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    startsAt: row.startsAt.toISOString(),
    status: row.status,
    company: row.companyId && row.companyName ? { id: row.companyId, name: row.companyName } : null,
    email: row.emailId && row.emailSubject ? { id: row.emailId, subject: row.emailSubject } : null,
    onCalendar: Boolean(row.googleEventId),
    companyNameGuess: row.companyId ? null : row.companyNameGuess,
  };
}

/** 自分の予定を、条件に合うものだけ日時の早い順に読む */
export async function selectSchedules(
  db: Db,
  userId: string,
  where?: SQL,
  limit?: number,
): Promise<ScheduleRow[]> {
  const query = db
    .select(scheduleColumns)
    .from(schedules)
    // つなぐ企業・メールも同じユーザーのものだけ（念のため）
    .leftJoin(companies, and(eq(companies.id, schedules.companyId), eq(companies.userId, userId)))
    .leftJoin(emails, and(eq(emails.id, schedules.emailId), eq(emails.userId, userId)))
    .where(and(eq(schedules.userId, userId), where))
    .orderBy(asc(schedules.startsAt), asc(schedules.id));
  return limit ? query.limit(limit) : query;
}
