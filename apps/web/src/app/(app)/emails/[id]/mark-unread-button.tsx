"use client";

// 「未読に戻す」。あとで読み直したいメールに使う。戻したら一覧へ移る（この画面にいると、また既読になるため）
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { EmailUpdateRequest } from "@job-hunt/shared";

export function MarkUnreadButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);

  function handleClick() {
    setError(false);
    startTransition(async () => {
      const body: EmailUpdateRequest = { isRead: false };
      const res = await fetch(`/api/emails/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setError(true);
        return;
      }
      router.push("/emails");
      // 一覧（レイアウト）をサーバーから読み直して、未読マークを付ける
      router.refresh();
    });
  }

  return (
    <div className="text-right">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="rounded-xl border border-line px-4 py-2 text-sm font-bold transition-colors hover:bg-canvas disabled:opacity-60"
      >
        {pending ? "戻しています…" : "未読に戻す"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-warn">
          未読に戻せませんでした。もう一度お試しください。
        </p>
      ) : null}
    </div>
  );
}
