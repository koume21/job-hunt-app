"use client";

// 「企業を追加」。企業名と採用ページの URL を入れてもらい、追加したら企業の詳細へ移る
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import type { CompanyDetail, CompanyCreateRequest } from "@job-hunt/shared";
import { sendJson } from "@/lib/client-api";

export function AddCompanyButton({ initialName }: { initialName?: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(form: FormData) {
    setError(null);
    const body: CompanyCreateRequest = {
      name: String(form.get("name") ?? ""),
      recruitUrl: String(form.get("recruitUrl") ?? "") || null,
    };
    startTransition(async () => {
      const result = await sendJson<CompanyDetail>("POST", "/api/companies", body);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      dialog.current?.close();
      router.push(`/companies/${result.data.id}`);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          dialog.current?.showModal();
        }}
        className="shrink-0 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
      >
        ＋ 企業を追加
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="add-company-title"
        className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl p-0 backdrop:bg-ink/40"
      >
        <form action={handleSubmit} className="p-6">
          <h2 id="add-company-title" className="text-lg font-bold">
            企業を追加
          </h2>
          <label className="mt-5 block text-sm font-bold">
            企業名
            <input
              name="name"
              required
              maxLength={100}
              defaultValue={initialName}
              className="mt-1.5 block w-full rounded-xl border border-line px-3 py-2.5 font-normal"
            />
          </label>
          <label className="mt-4 block text-sm font-bold">
            採用ページの URL（任意）
            <input
              name="recruitUrl"
              type="url"
              placeholder="https://"
              className="mt-1.5 block w-full rounded-xl border border-line px-3 py-2.5 font-normal"
            />
          </label>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            URL
            を入れると、ページから募集要項を読み取ります。読み取れないときは、あとで手入力できます。
          </p>
          {error ? (
            <p role="alert" className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">
              {error}
            </p>
          ) : null}
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold"
            >
              やめる
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {pending ? "追加しています…" : "追加する"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
