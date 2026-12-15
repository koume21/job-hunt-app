"use client";

// 予定の修正・手入力のダイアログ。日時は日本時間で入力する
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import {
  SCHEDULE_KINDS,
  SCHEDULE_KIND_LABELS,
  type EmailCompany,
  type ScheduleCreateRequest,
  type ScheduleItem,
} from "@job-hunt/shared";
import { sendJson } from "@/lib/client-api";
import { fromJstInputValue, toJstInputValue } from "@/lib/format";

type Props = {
  /** 選べる企業 */
  companies: EmailCompany[];
  /** ボタンの見た目 */
  triggerClassName: string;
  triggerLabel: string;
} & ({ mode: "edit"; schedule: ScheduleItem } | { mode: "create"; companyId?: string | null });

const inputClass = "mt-1.5 block w-full rounded-xl border border-line px-3 py-2.5 font-normal";

export function ScheduleDialog(props: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const editing = props.mode === "edit" ? props.schedule : null;
  const titleId = `schedule-dialog-${editing?.id ?? "new"}`;

  function handleSubmit(form: FormData) {
    setError(null);
    const body: ScheduleCreateRequest = {
      title: String(form.get("title") ?? ""),
      kind: String(form.get("kind")) as ScheduleCreateRequest["kind"],
      startsAt: fromJstInputValue(String(form.get("startsAt") ?? "")),
      companyId: String(form.get("companyId") ?? "") || null,
    };
    startTransition(async () => {
      const result = editing
        ? await sendJson("PATCH", `/api/schedules/${editing.id}`, body)
        : await sendJson("POST", "/api/schedules", body);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      dialog.current?.close();
      router.refresh();
    });
  }

  const defaultCompany = editing
    ? (editing.company?.id ?? "")
    : props.mode === "create"
      ? (props.companyId ?? "")
      : "";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          dialog.current?.showModal();
        }}
        className={props.triggerClassName}
      >
        {props.triggerLabel}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl p-0 backdrop:bg-ink/40"
      >
        <form action={handleSubmit} className="p-6 text-left">
          <h2 id={titleId} className="text-lg font-bold">
            {editing ? "予定を修正" : "予定を追加"}
          </h2>
          <label className="mt-5 block text-sm font-bold">
            内容
            <input
              name="title"
              required
              maxLength={100}
              defaultValue={editing?.title}
              placeholder="例：一次面接"
              className={inputClass}
            />
          </label>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-bold">
              種類
              <select name="kind" defaultValue={editing?.kind ?? "deadline"} className={inputClass}>
                {SCHEDULE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {SCHEDULE_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-bold">
              日時
              <input
                name="startsAt"
                type="datetime-local"
                required
                defaultValue={editing ? toJstInputValue(editing.startsAt) : undefined}
                className={inputClass}
              />
            </label>
          </div>
          <label className="mt-4 block text-sm font-bold">
            企業
            <select name="companyId" defaultValue={defaultCompany} className={inputClass}>
              <option value="">（企業なし）</option>
              {props.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            {editing?.status === "pending"
              ? "修正しても、カレンダーには「カレンダーに登録」を押すまで入りません。"
              : "Google カレンダーの予定も書き換えます。"}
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
              {pending ? "保存しています…" : editing ? "保存する" : "追加してカレンダーに登録"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
