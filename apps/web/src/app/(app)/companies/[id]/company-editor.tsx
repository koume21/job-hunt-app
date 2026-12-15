"use client";

// 企業名・選考状況・採用ページの URL の変更と、企業の削除
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  COMPANY_STATUSES,
  COMPANY_STATUS_LABELS,
  type CompanyDetail,
  type CompanyStatus,
  type CompanyUpdateRequest,
} from "@job-hunt/shared";
import { sendJson } from "@/lib/client-api";

export function CompanyEditor({ company }: { company: CompanyDetail }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function update(body: CompanyUpdateRequest, after?: () => void) {
    setMessage(null);
    startTransition(async () => {
      const result = await sendJson<CompanyDetail>("PATCH", `/api/companies/${company.id}`, body);
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      after?.();
      router.refresh();
    });
  }

  function handleDelete() {
    if (!window.confirm(`「${company.name}」を削除しますか？関連するメールと予定は残ります。`))
      return;
    startTransition(async () => {
      const result = await sendJson<null>("DELETE", `/api/companies/${company.id}`);
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      router.push("/companies");
      router.refresh();
    });
  }

  return (
    <section className="rounded-2xl border border-line bg-white p-5 md:p-6">
      {editing ? (
        <form
          action={(form) =>
            update(
              {
                name: String(form.get("name") ?? ""),
                recruitUrl: String(form.get("recruitUrl") ?? "") || null,
              },
              () => setEditing(false),
            )
          }
          className="space-y-3"
        >
          <label className="block text-sm font-bold">
            企業名
            <input
              name="name"
              required
              maxLength={100}
              defaultValue={company.name}
              className="mt-1.5 block w-full rounded-xl border border-line px-3 py-2.5 font-normal"
            />
          </label>
          <label className="block text-sm font-bold">
            採用ページの URL
            <input
              name="recruitUrl"
              type="url"
              defaultValue={company.recruitUrl ?? ""}
              placeholder="https://"
              className="mt-1.5 block w-full rounded-xl border border-line px-3 py-2.5 font-normal"
            />
          </label>
          <div className="flex justify-end gap-2">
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
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold break-words md:text-2xl">{company.name}</h1>
            {company.recruitUrl ? (
              <a
                href={company.recruitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 block truncate text-xs text-brand underline"
              >
                {company.recruitUrl}
              </a>
            ) : (
              <p className="mt-1 text-xs text-muted">採用ページの URL は未登録です</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-xl border border-line px-3 py-1.5 text-xs font-bold hover:bg-canvas"
          >
            名前・URL を変える
          </button>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <label className="flex items-center gap-3 text-sm font-bold">
          選考状況
          <select
            value={company.status}
            disabled={pending}
            onChange={(e) => update({ status: e.target.value as CompanyStatus })}
            className="rounded-xl border border-line bg-white px-3 py-2 font-normal"
          >
            {COMPANY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {COMPANY_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={handleDelete}
          disabled={pending}
          className="text-xs font-bold text-red-600 hover:underline disabled:opacity-60"
        >
          この企業を削除
        </button>
      </div>

      {message ? (
        <p role="alert" className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">
          {message}
        </p>
      ) : null}
    </section>
  );
}
