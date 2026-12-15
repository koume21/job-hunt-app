"use client";

// 画面の読み込みでエラーが起きたときの表示（メニューはそのまま出す）。
// API・DB の一時的な失敗が多いので、「もう一度読み込む」を目立たせる
import Link from "next/link";
import { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section
      role="alert"
      className="mx-auto mt-10 max-w-md rounded-2xl border border-line bg-white p-8 text-center"
    >
      <p className="text-lg font-bold">読み込めませんでした</p>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        通信が不安定か、サーバーで一時的な問題が起きた可能性があります。少し待ってから、もう一度お試しください。
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <button
          type="button"
          onClick={reset}
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
        >
          もう一度読み込む
        </button>
        <Link href="/" className="rounded-xl border border-line px-5 py-2.5 text-sm font-bold">
          ホームへ戻る
        </Link>
      </div>
      {error.digest ? (
        <p className="mt-4 text-[11px] text-muted">エラー番号：{error.digest}</p>
      ) : null}
    </section>
  );
}
