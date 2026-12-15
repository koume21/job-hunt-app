// ホーム（docs/04-screens.md「ホーム画面（やること中心）」、Figma「SP / ホーム」）。
// 確認を待っている候補、これからの予定（今日から 7 日分）、選考の進み具合
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  COMPANY_STATUS_LABELS,
  type CompanyStatus,
  type HomeResponse,
  type ScheduleItem,
} from "@job-hunt/shared";
import { PageHeader } from "@/components/page-header";
import { ApiRequestError, getFromApi } from "@/lib/api";
import { dateKey, formatDateWithWeekday, formatTime } from "@/lib/format";

async function loadHome(): Promise<HomeResponse> {
  try {
    return await getFromApi<HomeResponse>("/api/home");
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) redirect("/login");
    throw err;
  }
}

const hourFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Tokyo",
  hour: "numeric",
  hourCycle: "h23",
});
const todayFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "long",
  day: "numeric",
  weekday: "short",
});
const weekdayFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  weekday: "short",
});
const dayFormat = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", day: "numeric" });

function greeting(now: Date): string {
  const hour = Number(hourFormat.format(now));
  if (hour >= 4 && hour < 11) return "おはようございます";
  if (hour >= 11 && hour < 18) return "こんにちは";
  return "こんばんは";
}

/** 選考の進み具合で、いつも出す状況（辞退・不採用は 1 社以上のときだけ出す） */
const MAIN_STATUSES: CompanyStatus[] = ["entry", "document", "aptitude", "interview", "offer"];
const STATUS_COLORS: Record<CompanyStatus, string> = {
  entry: "bg-brand/25",
  document: "bg-brand/45",
  aptitude: "bg-brand/65",
  interview: "bg-brand",
  offer: "bg-ok",
  declined: "bg-line",
  rejected: "bg-muted/40",
};

export default async function HomePage() {
  const home = await loadHome();
  const now = new Date();

  return (
    <>
      <PageHeader title={greeting(now)} sub={todayFormat.format(now)} />
      <div className="mt-6 space-y-5">
        <PendingCard pending={home.pending} />
        <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-5 lg:space-y-0">
          <Upcoming items={home.upcoming} today={dateKey(now)} />
          <Progress counts={home.statusCounts} total={home.totalCompanies} />
        </div>
      </div>
    </>
  );
}

function PendingCard({ pending }: { pending: HomeResponse["pending"] }) {
  if (pending.count === 0) {
    return (
      <section className="rounded-2xl border border-line bg-white p-5">
        <p className="text-sm font-bold">確認を待っている候補はありません</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          メールは 1 時間ごとに自動で確認し、締切・選考日を見つけたらここに表示します。
        </p>
      </section>
    );
  }
  return (
    <section className="rounded-2xl bg-brand p-5 text-white md:p-6">
      <p className="text-xs font-bold opacity-85">メールから見つけた締切・選考日</p>
      <p className="mt-2 flex items-center gap-2 text-lg font-bold">
        <span className="rounded-md bg-yellow-300 px-2 py-0.5 text-2xl text-ink">
          {pending.count}件
        </span>
        が確認を待っています
      </p>
      <ul className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
        {pending.items.map((s) => (
          <li key={s.id} className="min-w-0 rounded-xl bg-white/15 px-4 py-3">
            <p className="text-xs opacity-85">
              {formatDateWithWeekday(s.startsAt)}
              {s.company ? `　${s.company.name}` : ""}
            </p>
            <p className="mt-0.5 truncate text-sm font-bold">{s.title}</p>
          </li>
        ))}
      </ul>
      <Link
        href="/companies"
        className="mt-4 block rounded-xl bg-white py-3 text-center text-sm font-bold text-ink transition-colors hover:bg-brand-soft"
      >
        候補を確認する
      </Link>
    </section>
  );
}

function Upcoming({ items, today }: { items: ScheduleItem[]; today: string }) {
  // 日付ごとにまとめる（items は日時の早い順）
  const days: { key: string; items: ScheduleItem[] }[] = [];
  for (const s of items) {
    const key = dateKey(new Date(s.startsAt));
    const last = days.at(-1);
    if (last?.key === key) last.items.push(s);
    else days.push({ key, items: [s] });
  }

  return (
    <section className="rounded-2xl border border-line bg-white p-5 md:p-6">
      <h2 className="flex items-center gap-2 font-bold">
        これからの予定
        <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-medium">
          7日間 {items.length}件
        </span>
      </h2>
      {days.length === 0 ? (
        <p className="mt-4 text-sm leading-relaxed text-muted">
          7 日以内の予定はありません。候補を「カレンダーに登録」すると、ここに表示されます。
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {days.map((day) => {
            const isToday = day.key === today;
            const first = new Date(day.items[0].startsAt);
            return (
              <li key={day.key} className="flex gap-4 py-3 first:pt-0 last:pb-0">
                <div
                  className={`flex w-14 shrink-0 flex-col items-center justify-center self-start rounded-xl py-2 ${
                    isToday ? "bg-brand text-white" : "bg-canvas"
                  }`}
                >
                  <span className="text-lg font-bold">
                    {dayFormat.format(first).replace("日", "")}
                  </span>
                  <span className="text-[11px]">
                    {weekdayFormat.format(first)}
                    {isToday ? "・今日" : ""}
                  </span>
                </div>
                <ul className="min-w-0 flex-1 space-y-2.5">
                  {day.items.map((s) => (
                    <li key={s.id}>
                      <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                        {formatTime(s.startsAt)}
                        {s.company ? (
                          <Link
                            href={`/companies/${s.company.id}`}
                            className="rounded-full bg-brand-soft px-2 py-0.5 font-bold text-brand"
                          >
                            {s.company.name}
                          </Link>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-sm font-bold">{s.title}</p>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Progress({ counts, total }: { counts: Record<CompanyStatus, number>; total: number }) {
  const shown = (Object.keys(counts) as CompanyStatus[]).filter(
    (s) => MAIN_STATUSES.includes(s) || counts[s] > 0,
  );
  return (
    <section className="rounded-2xl border border-line bg-white p-5 md:p-6">
      <h2 className="flex items-center justify-between font-bold">
        選考の進み具合
        <span className="text-xs font-normal text-muted">全{total}社</span>
      </h2>
      {total === 0 ? (
        <p className="mt-4 text-sm leading-relaxed text-muted">
          まだ企業を登録していません。募集状況の画面から、エントリーした企業を追加しましょう。
        </p>
      ) : (
        <>
          <div className="mt-4 flex h-2.5 gap-1 overflow-hidden rounded-full" aria-hidden>
            {shown
              .filter((s) => counts[s] > 0)
              .map((s) => (
                <div
                  key={s}
                  className={`h-full rounded-full ${STATUS_COLORS[s]}`}
                  style={{ flexGrow: counts[s] }}
                />
              ))}
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {shown.map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span className={`size-2 rounded-full ${STATUS_COLORS[s]}`} />
                <span className="text-muted">{COMPANY_STATUS_LABELS[s]}</span>
                <span className="ml-auto font-bold">{counts[s]}社</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link href="/companies" className="mt-5 inline-block text-sm font-bold text-brand">
        企業の一覧を見る
      </Link>
    </section>
  );
}
