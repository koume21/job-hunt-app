// 企業の詳細（docs/04-screens.md「企業の行を開くと、募集要項と関連メールを表示」）
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import {
  SCHEDULE_KIND_LABELS,
  type CompanyDetail,
  type CompanyListResponse,
} from "@job-hunt/shared";
import { ChevronLeftIcon } from "@/components/icons";
import { ScheduleActions } from "@/components/schedule-actions";
import { ScheduleDialog } from "@/components/schedule-dialog";
import { ApiRequestError, getFromApi } from "@/lib/api";
import { formatDateTimeWithWeekday, formatShortDateTime } from "@/lib/format";
import { CompanyEditor } from "./company-editor";
import { JobDescription } from "./job-description";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const loadCompany = cache(async (id: string): Promise<CompanyDetail> => {
  if (!UUID_RE.test(id)) notFound();
  try {
    return await getFromApi<CompanyDetail>(`/api/companies/${id}`);
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) redirect("/login");
    if (err instanceof ApiRequestError && err.status === 404) notFound();
    throw err;
  }
});

export async function generateMetadata({
  params,
}: PageProps<"/companies/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: (await loadCompany(id)).name };
}

export default async function CompanyPage({ params }: PageProps<"/companies/[id]">) {
  const { id } = await params;
  const [company, { items: allCompanies }] = await Promise.all([
    loadCompany(id),
    getFromApi<CompanyListResponse>("/api/companies"),
  ]);
  const companyOptions = allCompanies.map(({ id, name }) => ({ id, name }));

  return (
    <>
      <Link
        href="/companies"
        className="inline-flex items-center gap-1 text-sm font-bold text-brand"
      >
        <ChevronLeftIcon className="size-4" />
        募集状況
      </Link>

      <div className="mt-4 space-y-4">
        <CompanyEditor company={company} />

        <JobDescription company={company} />

        <section className="rounded-2xl border border-line bg-white p-5 md:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold">予定・候補</h2>
            <ScheduleDialog
              mode="create"
              companyId={company.id}
              companies={companyOptions}
              triggerLabel="＋ 予定を追加"
              triggerClassName="rounded-xl border border-line px-3 py-1.5 text-xs font-bold"
            />
          </div>
          {company.schedules.length === 0 ? (
            <p className="mt-3 text-sm text-muted">まだありません</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {company.schedules.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-col gap-2 py-3 text-sm md:flex-row md:items-center md:gap-3"
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-bold">{formatDateTimeWithWeekday(s.startsAt)}</span>
                    <span>{s.title}</span>
                    <span className="text-xs text-muted">{SCHEDULE_KIND_LABELS[s.kind]}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        s.status === "pending" ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok"
                      }`}
                    >
                      {s.status === "pending" ? "未確認" : "登録済み"}
                    </span>
                  </div>
                  <ScheduleActions schedule={s} companies={companyOptions} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-white p-5 md:p-6">
          <h2 className="font-bold">関連メール</h2>
          {company.emails.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              まだありません。メール管理画面で、メールにこの企業を付けられます。
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {company.emails.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`/emails/${e.id}`}
                    prefetch={false}
                    className="flex items-center gap-3 py-3 text-sm hover:text-brand"
                  >
                    {!e.isRead ? <span className="size-2 shrink-0 rounded-full bg-brand" /> : null}
                    <span className={`min-w-0 flex-1 truncate ${e.isRead ? "" : "font-bold"}`}>
                      {e.subject}
                    </span>
                    <time dateTime={e.receivedAt} className="shrink-0 text-xs text-muted">
                      {formatShortDateTime(e.receivedAt)}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
