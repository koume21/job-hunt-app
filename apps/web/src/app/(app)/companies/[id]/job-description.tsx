"use client";

// 募集要項。取得した・手入力した本文を表示し、取り直しと手入力ができる
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { CompanyDetail } from "@job-hunt/shared";
import { EmailBody } from "@/app/(app)/emails/[id]/email-body";
import { sendJson } from "@/lib/client-api";
import { formatShortDateTime } from "@/lib/format";

export function JobDescription({ company }: { company: CompanyDetail }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function run(task: () => Promise<{ ok: boolean; message?: string }>) {
    setMessage(null);
    startTransition(async () => {
      const result = await task();
      if (!result.ok) {
        setMessage(result.message ?? "うまくいきませんでした");
        return;
      }
      setEditing(false);
      router.refresh();
    });
  }

  const status = company.jobDescriptionStatus;

  return (
    <section className="rounded-2xl border border-line bg-white p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold">募集要項</h2>
        <div className="flex gap-2">
          {company.recruitUrl ? (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run(() => sendJson("POST", `/api/companies/${company.id}/job-description/fetch`))
              }
              className="rounded-xl border border-line px-3 py-1.5 text-xs font-bold hover:bg-canvas disabled:opacity-60"
            >
              {pending && !editing ? "読み取っています…" : "ページから取り直す"}
            </button>
          ) : null}
          {!editing ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-xl border border-line px-3 py-1.5 text-xs font-bold hover:bg-canvas"
            >
              手入力する
            </button>
          ) : null}
        </div>
      </div>

      {status === "failed" ? (
        <p className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-xs leading-relaxed text-warn">
          採用ページから募集要項を読み取れませんでした。ページを開いて、必要なところを「手入力する」から貼り付けてください。
        </p>
      ) : null}

      {editing ? (
        <form
          action={(form) =>
            run(() =>
              sendJson("PATCH", `/api/companies/${company.id}`, {
                jobDescription: String(form.get("jobDescription") ?? ""),
              }),
            )
          }
          className="mt-3"
        >
          <textarea
            name="jobDescription"
            defaultValue={company.jobDescription ?? ""}
            rows={12}
            maxLength={20000}
            className="block w-full rounded-xl border border-line bg-canvas p-3 text-sm leading-relaxed"
          />
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-xl border border-line px-4 py-2 text-sm font-bold"
            >
              やめる
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
            >
              保存
            </button>
          </div>
        </form>
      ) : company.jobDescription ? (
        <>
          <div className="max-h-[32rem] overflow-y-auto rounded-xl bg-canvas px-4 py-1">
            <EmailBody text={company.jobDescription} />
          </div>
          <p className="mt-2 text-right text-xs text-muted">
            {status === "manual"
              ? "手入力"
              : company.jobDescriptionFetchedAt
                ? `取得 ${formatShortDateTime(company.jobDescriptionFetchedAt)}`
                : null}
          </p>
        </>
      ) : status !== "failed" ? (
        <p className="mt-3 text-sm text-muted">
          {company.recruitUrl
            ? "まだ取得していません。「ページから取り直す」で読み取れます。"
            : "採用ページの URL を登録するか、手入力してください。"}
        </p>
      ) : null}

      {message ? (
        <p role="alert" className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">
          {message}
        </p>
      ) : null}
    </section>
  );
}
