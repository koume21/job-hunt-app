"use client";

// 文章の項目の一覧（Figma「PC / 書類」の左）。項目名と文字数を出す
import Link from "next/link";
import { useRouter, useSelectedLayoutSegment } from "next/navigation";
import { useState, useTransition } from "react";
import { countChars, type DocumentCreateRequest, type DocumentItem } from "@job-hunt/shared";
import { sendJson } from "@/lib/client-api";

/** まだ項目がないときに出す、よく使う項目 */
const SUGGESTED_TITLES = ["自己PR", "ガクチカ", "長所・短所", "志望動機（共通）"];

export function DocumentList({ items }: { items: DocumentItem[] }) {
  const router = useRouter();
  const selectedId = useSelectedLayoutSegment();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  function create(title: string) {
    setError(null);
    const body: DocumentCreateRequest = { title };
    startTransition(async () => {
      const result = await sendJson<DocumentItem>("POST", "/api/documents", body);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setAdding(false);
      router.push(`/documents/${result.data.id}`);
      router.refresh();
    });
  }

  return (
    <div className="rounded-2xl border border-line bg-white p-3">
      <p className="px-2 pt-1 pb-2 text-xs font-bold text-muted">文章</p>
      {items.length > 0 ? (
        <ul className="space-y-1">
          {items.map((d) => {
            const chars = countChars(d.body);
            const selected = d.id === selectedId;
            return (
              <li key={d.id}>
                <Link
                  href={`/documents/${d.id}`}
                  aria-current={selected ? "page" : undefined}
                  className={`flex items-center justify-between gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${
                    selected ? "bg-brand-soft font-bold text-brand" : "font-bold hover:bg-canvas"
                  }`}
                >
                  <span className="min-w-0 truncate">{d.title}</span>
                  <span className="shrink-0 text-xs font-normal text-muted">
                    {chars > 0 ? `${chars.toLocaleString()}字` : "未入力"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="px-2 pb-2">
          <p className="text-xs leading-relaxed text-muted">
            まだ項目がありません。よく使う項目から始められます。
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTED_TITLES.map((t) => (
              <button
                key={t}
                type="button"
                disabled={pending}
                onClick={() => create(t)}
                className="rounded-full border border-line px-3 py-1 text-xs font-bold hover:bg-canvas disabled:opacity-60"
              >
                ＋ {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {adding ? (
        <form
          action={(form) => create(String(form.get("title") ?? ""))}
          className="mt-2 space-y-2 px-2 pb-1"
        >
          <input
            name="title"
            required
            maxLength={50}
            autoFocus
            aria-label="項目名"
            placeholder="例：志望動機（A社）"
            className="block w-full rounded-xl border border-line px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-bold"
            >
              やめる
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60"
            >
              追加する
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setAdding(true);
          }}
          className="mt-1 w-full rounded-xl px-3 py-3 text-left text-sm font-bold text-brand hover:bg-canvas"
        >
          ＋ 項目を追加
        </button>
      )}
      {error ? (
        <p role="alert" className="px-2 pb-1 text-xs text-warn">
          {error}
        </p>
      ) : null}
    </div>
  );
}
