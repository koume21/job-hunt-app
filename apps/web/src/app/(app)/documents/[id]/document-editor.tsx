"use client";

// 文章の編集。文字数と目安（この端末に保存）、保存、書き出し（テキスト・Word）、項目名の変更・削除
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import {
  countChars,
  safeFileName,
  toPlainText,
  toWordHtml,
  type DocumentItem,
  type DocumentUpdateRequest,
} from "@job-hunt/shared";
import { ChevronLeftIcon } from "@/components/icons";
import { sendJson } from "@/lib/client-api";
import { formatShortDateTime } from "@/lib/format";

const DEFAULT_TARGET = 400;
const targetKey = (id: string) => `job-hunt:document-target:${id}`;

function subscribeStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** 目安の文字数（端末ごとに localStorage に保存する。サーバーには送らない） */
function useTarget(id: string): [number, (value: number) => void] {
  const stored = useSyncExternalStore(
    subscribeStorage,
    () => window.localStorage.getItem(targetKey(id)),
    () => null,
  );
  const [local, setLocal] = useState<number | null>(null);
  const value = local ?? (Number(stored) > 0 ? Number(stored) : DEFAULT_TARGET);
  return [
    value,
    (next) => {
      window.localStorage.setItem(targetKey(id), String(next));
      setLocal(next);
    },
  ];
}

function download(filename: string, content: string, type: string) {
  // UTF-8 の BOM を付ける（古い Word・メモ帳でも文字化けしないように）
  const blob = new Blob(["﻿", content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function DocumentEditor({ doc }: { doc: DocumentItem }) {
  const router = useRouter();
  const [title, setTitle] = useState(doc.title);
  const [body, setBody] = useState(doc.body);
  const [saved, setSaved] = useState({ title: doc.title, body: doc.body, at: doc.updatedAt });
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [editingTarget, setEditingTarget] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [target, setTarget] = useTarget(doc.id);

  const chars = countChars(body);
  const dirty = body !== saved.body || title !== saved.title;
  const over = chars > target;

  // 保存していない変更があるときは、タブを閉じる前に確かめる
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function save(changes: DocumentUpdateRequest = { title, body }) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await sendJson<DocumentItem>("PATCH", `/api/documents/${doc.id}`, changes);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSaved({ title: result.data.title, body: result.data.body, at: result.data.updatedAt });
      setTitle(result.data.title);
      setRenaming(false);
      setNotice("保存しました");
      router.refresh(); // 一覧の文字数を更新する
    });
  }

  function remove() {
    if (!window.confirm(`「${saved.title}」を削除します。元に戻せません。よろしいですか？`)) return;
    startTransition(async () => {
      const result = await sendJson("DELETE", `/api/documents/${doc.id}`);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.push("/documents");
      router.refresh();
    });
  }

  function exportAs(kind: "txt" | "doc") {
    setExportOpen(false);
    const name = safeFileName(saved.title);
    if (kind === "txt") {
      download(`${name}.txt`, toPlainText(saved.title, body), "text/plain;charset=utf-8");
    } else {
      download(`${name}.doc`, toWordHtml(saved.title, body), "application/msword");
    }
  }

  return (
    <div>
      <Link
        href="/documents"
        className="inline-flex items-center gap-1 text-sm font-bold text-brand md:hidden"
      >
        <ChevronLeftIcon className="size-4" />
        書類
      </Link>

      <section className="mt-4 md:mt-0 md:rounded-2xl md:border md:border-line md:bg-white md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {renaming ? (
            <form action={() => save({ title })} className="flex min-w-0 flex-1 items-center gap-2">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={50}
                autoFocus
                aria-label="項目名"
                className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-lg font-bold"
              />
              <button type="submit" className="text-sm font-bold text-brand">
                決定
              </button>
              <button
                type="button"
                onClick={() => {
                  setTitle(saved.title);
                  setRenaming(false);
                }}
                className="text-sm font-bold text-muted"
              >
                やめる
              </button>
            </form>
          ) : (
            <h2 className="min-w-0 truncate text-xl font-bold">{saved.title}</h2>
          )}
          <p className="text-xs text-muted">最終保存 {formatShortDateTime(saved.at)}</p>
        </div>

        <textarea
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            setNotice(null);
          }}
          onKeyDown={(e) => {
            // Ctrl+S・⌘S で保存
            if ((e.metaKey || e.ctrlKey) && e.key === "s") {
              e.preventDefault();
              if (dirty && !pending) save();
            }
          }}
          aria-label={`${saved.title}の本文`}
          placeholder="ここに文章を書きます"
          className="mt-4 block min-h-80 w-full resize-y rounded-2xl border border-line bg-white p-4 text-[15px] leading-8 md:border-transparent md:bg-canvas md:p-5"
        />

        <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center">
          <div className="flex flex-1 items-center justify-between gap-4 md:justify-start">
            <div className="w-32" aria-live="polite">
              <p className={`text-sm font-bold ${over ? "text-warn" : ""}`}>
                {chars.toLocaleString()} / {target.toLocaleString()}字
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
                <div
                  className={`h-full rounded-full ${over ? "bg-warn" : "bg-brand"}`}
                  style={{ width: `${Math.min(100, (chars / target) * 100)}%` }}
                />
              </div>
            </div>
            {editingTarget ? (
              <form
                action={(form) => {
                  const value = Math.floor(Number(form.get("target")));
                  if (value > 0) setTarget(value);
                  setEditingTarget(false);
                }}
                className="flex items-center gap-2"
              >
                <input
                  name="target"
                  type="number"
                  min={1}
                  max={20000}
                  defaultValue={target}
                  autoFocus
                  aria-label="目安の文字数"
                  className="w-24 rounded-lg border border-line px-2 py-1 text-sm"
                />
                <button type="submit" className="text-sm font-bold text-brand">
                  決定
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setEditingTarget(true)}
                className="text-sm font-bold text-brand"
              >
                目安の文字数を変える
              </button>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 md:flex-row">
            <div className="relative">
              <button
                type="button"
                aria-expanded={exportOpen}
                onClick={() => setExportOpen((v) => !v)}
                className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm font-bold md:w-auto md:py-2.5"
              >
                ファイルに書き出す
              </button>
              {exportOpen ? (
                <div className="absolute right-0 bottom-full z-10 mb-2 w-56 rounded-xl border border-line bg-white p-1 shadow-lg md:top-full md:bottom-auto md:mt-2 md:mb-0">
                  <button
                    type="button"
                    onClick={() => exportAs("txt")}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-canvas"
                  >
                    テキスト（.txt）
                  </button>
                  <button
                    type="button"
                    onClick={() => exportAs("doc")}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-canvas"
                  >
                    Word（.doc）
                  </button>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              disabled={!dirty || pending}
              onClick={() => save()}
              className="rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-50 md:py-2.5"
            >
              {pending ? "保存しています…" : dirty ? "変更を保存" : "保存済み"}
            </button>
          </div>
        </div>

        {error ? (
          <p role="alert" className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">
            {error}
          </p>
        ) : notice ? (
          <p role="status" className="mt-3 text-right text-xs text-ok">
            {notice}
          </p>
        ) : null}

        <div className="mt-6 flex justify-end gap-4 border-t border-line pt-4 text-xs">
          {!renaming ? (
            <button
              type="button"
              onClick={() => setRenaming(true)}
              className="font-bold text-muted hover:text-ink"
            >
              項目名を変える
            </button>
          ) : null}
          <button type="button" onClick={remove} className="font-bold text-warn">
            この項目を削除
          </button>
        </div>
      </section>
    </div>
  );
}
