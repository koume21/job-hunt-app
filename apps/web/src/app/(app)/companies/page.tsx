// 募集状況（docs/04-screens.md「エントリー企業の募集状況確認画面」、Figma「PC / 募集状況」）
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CompanyListItem, CompanyListResponse, ScheduleListResponse } from "@job-hunt/shared";
import { ChevronRightIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { ApiRequestError, getFromApi } from "@/lib/api";
import { dateKey, formatDateWithWeekday, startOfJstDayIso } from "@/lib/format";
import { AddCompanyButton } from "./add-company-button";
import { Candidates } from "./candidates";

export const metadata: Metadata = { title: "募集状況" };

async function load(): Promise<[CompanyListResponse, ScheduleListResponse]> {
  try {
    return await Promise.all([
      getFromApi<CompanyListResponse>("/api/companies"),
      // 過ぎた日の候補は出さない（ホーム・メニューの件数と同じ数え方）
      getFromApi<ScheduleListResponse>(
        `/api/schedules?status=pending&from=${encodeURIComponent(startOfJstDayIso())}`,
      ),
    ]);
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) redirect("/login");
    throw err;
  }
}

export default async function CompaniesPage() {
  const [{ items }, { items: candidates }] = await load();
  const today = dateKey(new Date());

  return (
    <>
      <PageHeader
        title="募集状況"
        description="エントリーした企業と、メールから見つけた締切・選考日の候補"
      />

      <Candidates items={candidates} companies={items.map(({ id, name }) => ({ id, name }))} />

      <section className="mt-6 rounded-2xl border border-line bg-white p-5 md:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-bold">
            エントリーした企業
            <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-medium whitespace-nowrap">
              {items.length}社
            </span>
          </h2>
          <AddCompanyButton />
        </div>

        {items.length === 0 ? (
          <p className="mt-6 rounded-xl bg-canvas px-4 py-8 text-center text-sm text-muted">
            まだ企業を登録していません。「企業を追加」から、エントリーした企業を登録しましょう。
          </p>
        ) : (
          <div className="mt-4">
            {/* PC だけ表の見出しを出す */}
            <div className="hidden grid-cols-[minmax(0,1.3fr)_7rem_minmax(0,2fr)_8rem_1rem] gap-3 rounded-xl bg-canvas px-4 py-2.5 text-xs text-muted md:grid">
              <span>企業名</span>
              <span>選考状況</span>
              <span>次の予定</span>
              <span>募集要項</span>
              <span />
            </div>
            <ul className="divide-y divide-line">
              {items.map((item) => (
                <CompanyRow key={item.id} item={item} today={today} />
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}

function CompanyRow({ item, today }: { item: CompanyListItem; today: string }) {
  return (
    <li>
      <Link
        href={`/companies/${item.id}`}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-1 py-4 transition-colors hover:bg-canvas md:grid-cols-[minmax(0,1.3fr)_7rem_minmax(0,2fr)_8rem_1rem] md:px-4"
      >
        <span className="truncate font-bold">{item.name}</span>
        <span className="justify-self-end md:justify-self-start">
          <StatusBadge status={item.status} />
        </span>
        <span className="col-span-2 min-w-0 text-sm md:col-span-1">
          <NextSchedule item={item} today={today} />
        </span>
        <span className="hidden text-xs text-muted md:block">
          <JobDescriptionState status={item.jobDescriptionStatus} />
        </span>
        <ChevronRightIcon className="hidden size-4 text-muted md:block" />
      </Link>
    </li>
  );
}

function NextSchedule({ item, today }: { item: CompanyListItem; today: string }) {
  const next = item.nextSchedule;
  if (next) {
    const isToday = dateKey(new Date(next.startsAt)) === today;
    return (
      <span className="flex min-w-0 items-center gap-2">
        <span
          className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-bold ${isToday ? "bg-yellow-300 text-ink" : "text-ink"}`}
        >
          {formatDateWithWeekday(next.startsAt)}
          {isToday ? " 今日" : ""}
        </span>
        <span className="truncate">{next.title}</span>
      </span>
    );
  }
  if (item.pendingCount > 0) {
    return <span className="text-xs text-brand">候補{item.pendingCount}件が確認待ち</span>;
  }
  return <span className="text-xs text-muted">—</span>;
}

function JobDescriptionState({ status }: { status: CompanyListItem["jobDescriptionStatus"] }) {
  switch (status) {
    case "fetched":
      return "取得済み";
    case "manual":
      return "手入力";
    case "failed":
      return <span className="text-warn">読み取れませんでした</span>;
    default:
      return "未登録";
  }
}
