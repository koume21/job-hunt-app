// メール本文（Figma「PC / メール管理」の右側、「SP / メール本文」）。開くと API が既読にする
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { CompanyListResponse, EmailDetail } from "@job-hunt/shared";
import { ChevronLeftIcon } from "@/components/icons";
import { ApiRequestError, getFromApi } from "@/lib/api";
import { formatDateTimeWithWeekday } from "@/lib/format";
import { CompanySelect } from "./company-select";
import { EmailBody } from "./email-body";
import { MarkUnreadButton } from "./mark-unread-button";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** メタデータと画面で 2 回呼ばれるので、1 回のリクエストの中では使い回す */
const loadEmail = cache(async (id: string): Promise<EmailDetail> => {
  if (!UUID_RE.test(id)) notFound();
  try {
    return await getFromApi<EmailDetail>(`/api/emails/${id}`);
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) redirect("/login");
    if (err instanceof ApiRequestError && err.status === 404) notFound();
    throw err;
  }
});

export async function generateMetadata({ params }: PageProps<"/emails/[id]">): Promise<Metadata> {
  const { id } = await params;
  const email = await loadEmail(id);
  return { title: email.subject };
}

export default async function EmailPage({ params }: PageProps<"/emails/[id]">) {
  const { id } = await params;
  const [email, { items: companies }] = await Promise.all([
    loadEmail(id),
    getFromApi<CompanyListResponse>("/api/companies"),
  ]);
  const from = email.fromName ? `${email.fromName} <${email.fromAddress}>` : email.fromAddress;

  return (
    <>
      <Link
        href="/emails"
        className="mb-4 inline-flex items-center gap-1 text-sm font-bold text-brand md:hidden"
      >
        <ChevronLeftIcon className="size-4" />
        メール
      </Link>

      <article className="rounded-2xl border border-line bg-white p-5 md:p-8">
        <div className="flex flex-wrap items-center gap-3">
          {email.company ? (
            <span className="inline-block rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand">
              {email.company.name}
            </span>
          ) : null}
          <div className="ml-auto">
            <CompanySelect
              emailId={email.id}
              current={email.company}
              companies={companies.map(({ id, name }) => ({ id, name }))}
            />
          </div>
        </div>
        <h2 className="mt-3 text-xl leading-snug font-bold break-words md:text-2xl">
          {email.subject}
        </h2>
        <div className="mt-3 flex flex-col gap-1 text-xs text-muted md:flex-row md:flex-wrap md:items-center md:gap-x-3">
          <span className="break-all">{from}</span>
          <time dateTime={email.receivedAt}>{formatDateTimeWithWeekday(email.receivedAt)}</time>
        </div>

        {email.schedules.length > 0 ? (
          <section className="mt-5 rounded-xl bg-brand-soft p-4 md:flex md:items-center md:justify-between md:gap-4">
            <div>
              <h3 className="text-sm font-bold text-brand">
                このメールから候補を{email.schedules.length}件見つけました
              </h3>
              <ul className="mt-2 space-y-1 text-xs text-brand">
                {email.schedules.map((s) => (
                  <li key={s.id} className="flex flex-col md:flex-row md:gap-3">
                    <span>{formatDateTimeWithWeekday(s.startsAt)}</span>
                    <span>{s.title}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/companies"
              className="mt-3 block shrink-0 rounded-xl bg-brand px-4 py-2.5 text-center text-sm font-bold text-white transition-colors hover:bg-brand-dark md:mt-0"
            >
              候補を確認する
            </Link>
          </section>
        ) : null}

        <EmailBody text={email.body} />

        <div className="mt-8 flex justify-end border-t border-line pt-4">
          <MarkUnreadButton id={email.id} />
        </div>
      </article>
    </>
  );
}
