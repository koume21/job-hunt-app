import Link from "next/link";

/** 見つからないときの中身（ログイン後の画面と、それ以外で共通） */
export function NotFoundMessage() {
  return (
    <section className="mx-auto mt-10 max-w-md rounded-2xl border border-line bg-white p-8 text-center">
      <p className="text-sm font-bold text-brand">404</p>
      <p className="mt-1 text-lg font-bold">ページが見つかりません</p>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        削除されたか、URL が間違っている可能性があります。
      </p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white"
      >
        ホームへ戻る
      </Link>
    </section>
  );
}
