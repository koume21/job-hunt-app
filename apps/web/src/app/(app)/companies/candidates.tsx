// 未確認の候補（Figma「PC / 募集状況」の上半分）。AI がメールから見つけた締切・選考日を、登録・修正・削除する
import Link from "next/link";
import type { EmailCompany, ScheduleItem } from "@job-hunt/shared";
import { ScheduleActions } from "@/components/schedule-actions";
import { formatTime, toJstInputValue } from "@/lib/format";
import { AddGuessedCompany } from "./add-guessed-company";

const weekdayFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  weekday: "short",
});

function DateBox({ iso }: { iso: string }) {
  const [, month, day] = toJstInputValue(iso).slice(0, 10).split("-");
  return (
    <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-white py-2">
      <span className="text-base font-bold">
        {Number(month)}/{Number(day)}
      </span>
      <span className="text-[11px] text-muted">
        {weekdayFormat.format(new Date(iso))} {formatTime(iso)}
      </span>
    </div>
  );
}

export function Candidates({
  items,
  companies,
}: {
  items: ScheduleItem[];
  companies: EmailCompany[];
}) {
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="candidates-title"
      className="mt-6 rounded-2xl border border-line bg-white p-5 md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="candidates-title" className="flex items-center gap-2 font-bold">
          未確認の候補
          <span className="rounded-md bg-yellow-300 px-1.5 py-0.5 text-xs font-bold whitespace-nowrap">
            {items.length}件
          </span>
        </h2>
        <p className="text-xs text-muted">
          登録すると、Google カレンダーに予定が入り通知が届きます
        </p>
      </div>
      <ul className="mt-4 space-y-3">
        {items.map((s) => (
          <li
            key={s.id}
            className="flex flex-col gap-3 rounded-xl bg-canvas p-3 md:flex-row md:items-center md:gap-4"
          >
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <DateBox iso={s.startsAt} />
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{s.title}</span>
                  {s.company ? (
                    <Link
                      href={`/companies/${s.company.id}`}
                      className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand"
                    >
                      {s.company.name}
                    </Link>
                  ) : s.companyNameGuess ? (
                    <AddGuessedCompany name={s.companyNameGuess} />
                  ) : null}
                </p>
                {s.email ? (
                  <p className="mt-1 truncate text-xs text-muted">
                    メール「
                    <Link
                      href={`/emails/${s.email.id}`}
                      prefetch={false}
                      className="hover:text-brand"
                    >
                      {s.email.subject}
                    </Link>
                    」から見つけました
                  </p>
                ) : null}
              </div>
            </div>
            <ScheduleActions schedule={s} companies={companies} />
          </li>
        ))}
      </ul>
    </section>
  );
}
