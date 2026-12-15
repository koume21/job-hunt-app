"use client";

// メールの一覧。最初のページはサーバーで読み、「もっと見る」で続きをブラウザから読む
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { useState } from "react";
import type { EmailListItem, EmailListResponse } from "@job-hunt/shared";
import { formatShortDateTime } from "@/lib/format";

export function EmailList({ initial }: { initial: EmailListResponse }) {
  const selectedId = useSelectedLayoutSegment();
  const [items, setItems] = useState(initial.items);
  const [nextCursor, setNextCursor] = useState(initial.nextCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  /** この画面で開いたメール（開くと API が既読にするので、一覧の未読マークも消す） */
  const [opened, setOpened] = useState<Set<string>>(() => new Set());

  // 「未読に戻す」などでサーバーから読み直したときは、最初のページから表示し直す
  // （effect ではなく描画中に前の値と比べて直す。React のドキュメントの「props が変わったときに state を調整する」）
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setItems(initial.items);
    setNextCursor(initial.nextCursor);
    setOpened(new Set());
  }
  if (selectedId && !opened.has(selectedId)) {
    setOpened(new Set(opened).add(selectedId));
  }

  async function loadMore() {
    if (!nextCursor) return;
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`/api/emails?cursor=${encodeURIComponent(nextCursor)}`, {
        headers: { accept: "application/json" },
      });
      if (!res.ok) throw new Error(String(res.status));
      const page = (await res.json()) as EmailListResponse;
      setItems((prev) => [...prev, ...page.items.filter((i) => !prev.some((p) => p.id === i.id))]);
      setNextCursor(page.nextCursor);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-white p-8 text-center">
        <p className="text-sm">まだ就活メールがありません</p>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Gmail から 1 時間ごとに自動で取り込みます。初めて連携したときは、直近 30
          日分を少しずつ取り込むため、そろうまで時間がかかることがあります。
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-white p-2">
      <ul>
        {items.map((item) => (
          <EmailRow
            key={item.id}
            item={item}
            selected={item.id === selectedId}
            unread={!item.isRead && !opened.has(item.id)}
          />
        ))}
      </ul>
      {nextCursor ? (
        <div className="p-2">
          <button
            type="button"
            onClick={loadMore}
            disabled={loading}
            className="w-full rounded-xl border border-line px-4 py-2.5 text-sm font-bold transition-colors hover:bg-canvas disabled:opacity-60"
          >
            {loading ? "読み込んでいます…" : "もっと見る"}
          </button>
          {error ? (
            <p role="alert" className="mt-2 text-center text-xs text-warn">
              読み込めませんでした。もう一度お試しください。
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function EmailRow({
  item,
  selected,
  unread,
}: {
  item: EmailListItem;
  selected: boolean;
  unread: boolean;
}) {
  return (
    <li>
      <Link
        href={`/emails/${item.id}`}
        // 本文の API は開くと既読にするので、先読み（prefetch）で既読にならないよう止める
        prefetch={false}
        aria-current={selected ? "page" : undefined}
        className={`block rounded-xl px-4 py-3.5 transition-colors ${
          selected ? "bg-brand-soft" : "hover:bg-canvas"
        }`}
      >
        <div className="flex items-center gap-2">
          {unread ? (
            <span className="size-2 shrink-0 rounded-full bg-brand">
              <span className="sr-only">未読</span>
            </span>
          ) : null}
          {item.company ? (
            <span className="truncate rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand">
              {item.company.name}
            </span>
          ) : (
            <span className="truncate text-xs text-muted">{item.fromName ?? item.fromAddress}</span>
          )}
          <time dateTime={item.receivedAt} className="ml-auto shrink-0 text-xs text-muted">
            {formatShortDateTime(item.receivedAt)}
          </time>
        </div>
        <p className={`mt-1.5 truncate text-sm ${unread ? "font-bold" : "font-medium"}`}>
          {item.subject}
        </p>
        {item.preview ? <p className="mt-1 truncate text-xs text-muted">{item.preview}</p> : null}
      </Link>
    </li>
  );
}
