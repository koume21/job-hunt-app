"use client";

// 「連携を解除する」：Google でトークンを無効にし、メールの取得とカレンダーへの登録を止める
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { sendJson } from "@/lib/client-api";

export function DisconnectButton({ connected }: { connected: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function disconnect() {
    if (
      !window.confirm(
        "Google との連携を解除します。メールの取得とカレンダーへの登録が止まります（保存済みのデータは残ります）。よろしいですか？",
      )
    ) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await sendJson("DELETE", "/api/me/google");
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.refresh();
    });
  }

  if (!connected) {
    return (
      <p className="shrink-0 text-xs text-muted md:max-w-56 md:text-right">
        連携し直すには、ログアウトしてもう一度 Google でログインしてください。
      </p>
    );
  }
  return (
    <div className="shrink-0">
      <button
        type="button"
        disabled={pending}
        onClick={disconnect}
        className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold transition-colors hover:bg-canvas disabled:opacity-60"
      >
        {pending ? "解除しています…" : "連携を解除する"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-warn">
          {error}
        </p>
      ) : null}
    </div>
  );
}
