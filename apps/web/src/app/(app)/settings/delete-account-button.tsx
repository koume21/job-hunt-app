"use client";

// 「アカウントとデータを削除する」。間違って押さないよう、確認の言葉を入力してもらう
import { useRef, useState, useTransition } from "react";
import { sendJson } from "@/lib/client-api";
import { logout } from "./actions";

const CONFIRM_WORD = "削除";

export function DeleteAccountButton() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [word, setWord] = useState("");

  function handleSubmit(form: FormData) {
    setError(null);
    const deleteCalendarEvents = form.get("calendar") === "on";
    startTransition(async () => {
      const result = await sendJson("DELETE", "/api/me", { deleteCalendarEvents });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      // セッションも消えているので、Cookie を消してログイン画面へ
      await logout();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setWord("");
          dialog.current?.showModal();
        }}
        className="shrink-0 rounded-xl border border-line px-4 py-2.5 text-sm font-bold text-warn transition-colors hover:bg-warn-soft"
      >
        アカウントとデータを削除する
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="delete-account-title"
        className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl p-0 backdrop:bg-ink/40"
      >
        <form action={handleSubmit} className="p-6">
          <h2 id="delete-account-title" className="text-lg font-bold">
            アカウントとデータを削除
          </h2>
          <p className="mt-3 text-sm leading-relaxed">
            メール・企業・候補と予定・書類をすべて削除し、Google との連携も解除します。
            <strong className="text-warn">元に戻せません。</strong>
          </p>
          <label className="mt-4 flex items-start gap-2 rounded-xl bg-canvas px-4 py-3 text-sm">
            <input type="checkbox" name="calendar" className="mt-1" />
            <span>
              このアプリで Google カレンダーに登録した、これからの予定も削除する
              <span className="mt-0.5 block text-xs text-muted">
                チェックしなければ、カレンダーの予定はそのまま残ります
              </span>
            </span>
          </label>
          <label className="mt-4 block text-sm font-bold">
            確認のため「{CONFIRM_WORD}」と入力してください
            <input
              value={word}
              onChange={(e) => setWord(e.target.value)}
              autoComplete="off"
              className="mt-1.5 block w-full rounded-xl border border-line px-3 py-2.5 font-normal"
            />
          </label>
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
              disabled={pending || word.trim() !== CONFIRM_WORD}
              className="rounded-xl bg-warn px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {pending ? "削除しています…" : "削除する"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
