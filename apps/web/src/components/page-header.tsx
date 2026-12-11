import Link from "next/link";
import type { ReactNode } from "react";
import { SettingsIcon } from "./icons";

/** 各画面の見出し。右上に設定アイコンを置く（docs/04-screens.md「画面遷移」） */
export function PageHeader({
  title,
  sub,
  description,
}: {
  title: string;
  /** 見出しの上の小さな文字 */
  sub?: ReactNode;
  /** 見出しの下の説明（PC だけ表示する） */
  description?: ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div>
        {sub ? <p className="text-xs text-muted">{sub}</p> : null}
        <h1 className="text-xl font-bold md:text-2xl">{title}</h1>
        {description ? (
          <p className="mt-1 hidden text-xs text-muted md:block">{description}</p>
        ) : null}
      </div>
      <Link
        href="/settings"
        aria-label="設定"
        className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-white text-ink transition-colors hover:bg-canvas"
      >
        <SettingsIcon className="size-5" />
      </Link>
    </header>
  );
}

/** まだ作っていない画面の中身（あとのフェーズで作る） */
export function ComingSoon({ phase, children }: { phase: string; children: ReactNode }) {
  return (
    <section className="mt-6 rounded-2xl border border-dashed border-line bg-white p-8 text-center">
      <p className="text-sm text-muted">{children}</p>
      <p className="mt-2 text-xs text-muted">（{phase} で作ります）</p>
    </section>
  );
}
