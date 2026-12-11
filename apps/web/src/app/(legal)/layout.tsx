// 利用規約・プライバシーポリシーの共通レイアウト（ログインしていなくても見られる）
import Link from "next/link";
import { Brand } from "@/components/brand";
import { ChevronLeftIcon } from "@/components/icons";

export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Brand />
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
          >
            <ChevronLeftIcon className="size-4" />
            アプリに戻る
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10">
        <article className="legal">{children}</article>
      </main>
    </div>
  );
}
