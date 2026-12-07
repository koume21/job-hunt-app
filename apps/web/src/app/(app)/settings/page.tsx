import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { GoogleConnectionStatus, MeResponse } from "@job-hunt/shared";
import { ChevronRightIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { ApiRequestError, getFromApi } from "@/lib/api";
import { logout } from "./actions";

export const metadata: Metadata = { title: "設定" };

const dateTimeFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

async function loadMe(): Promise<MeResponse> {
  try {
    return await getFromApi<MeResponse>("/api/me");
  } catch (err) {
    // セッションが切れていた（API が 401）ならログインし直してもらう
    if (err instanceof ApiRequestError && err.status === 401) redirect("/login");
    throw err;
  }
}

export default async function SettingsPage() {
  const me = await loadMe();
  const { status } = me.google;

  return (
    <>
      <PageHeader title="設定" />

      <div className="mt-6 space-y-4">
        {/* Google との連携 */}
        <section className="rounded-2xl border border-line bg-white p-5 md:p-6">
          <div className="flex items-center gap-3">
            <Avatar name={me.name} email={me.email} image={me.image} />
            <div className="min-w-0">
              <h2 className="font-bold">Google との連携</h2>
              <p className="truncate text-xs text-muted">{me.email}</p>
            </div>
          </div>

          <ul className="mt-5 space-y-2">
            <PermissionRow
              label="Gmail の読み取り"
              granted={me.google.gmail}
              status={status}
              note={
                me.lastSyncedAt
                  ? `最終取得 ${dateTimeFormat.format(new Date(me.lastSyncedAt))}`
                  : "まだ取得していません"
              }
            />
            <PermissionRow
              label="Google カレンダーへの予定の追加"
              granted={me.google.calendar}
              status={status}
            />
          </ul>

          <StatusMessage status={status} gmail={me.google.gmail} calendar={me.google.calendar} />

          <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 md:flex-row md:items-center md:justify-between">
            <p className="text-xs leading-relaxed text-muted">
              解除すると、メールの取得とカレンダーへの登録が止まります。保存済みのデータは残ります。
            </p>
            <button
              type="button"
              disabled
              title="準備中です"
              className="shrink-0 rounded-xl border border-line px-4 py-2.5 text-sm font-bold text-muted"
            >
              連携を解除する（準備中）
            </button>
          </div>
        </section>

        {/* アカウントの削除（F8 で作る） */}
        <section className="rounded-2xl border border-line bg-white p-5 md:p-6">
          <h2 className="font-bold">アカウントの削除</h2>
          <div className="mt-2 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <p className="text-xs leading-relaxed text-muted">
              メール・企業・候補・書類・ファイルをすべて削除し、Google
              との連携も解除します。元に戻せません。
            </p>
            <button
              type="button"
              disabled
              title="準備中です"
              className="shrink-0 rounded-xl border border-line px-4 py-2.5 text-sm font-bold text-muted"
            >
              アカウントとデータを削除する（準備中）
            </button>
          </div>
        </section>

        {/* 規約・ログアウト */}
        <section className="divide-y divide-line rounded-2xl border border-line bg-white">
          <MenuLink href="/terms">利用規約</MenuLink>
          <MenuLink href="/privacy">プライバシーポリシー</MenuLink>
          <form action={logout}>
            <button
              type="submit"
              className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium transition-colors hover:bg-canvas md:px-6"
            >
              ログアウト
              <ChevronRightIcon className="size-4 text-muted" />
            </button>
          </form>
        </section>
      </div>
    </>
  );
}

function Avatar({
  name,
  email,
  image,
}: {
  name: string | null;
  email: string;
  image: string | null;
}) {
  if (image) {
    // Google のアイコン画像。next/image の最適化は Workers では使わないので img で表示する
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" className="size-10 rounded-full" referrerPolicy="no-referrer" />;
  }
  return (
    <span className="grid size-10 place-items-center rounded-full bg-brand-soft font-bold text-brand">
      {(name ?? email).slice(0, 1).toUpperCase()}
    </span>
  );
}

function PermissionRow({
  label,
  granted,
  status,
  note,
}: {
  label: string;
  granted: boolean;
  status: GoogleConnectionStatus;
  note?: string;
}) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-4 py-3">
      <span className="text-sm">{label}</span>
      <span className="flex shrink-0 items-center gap-3">
        {note && granted && status === "connected" ? (
          <span className="hidden text-xs text-muted sm:inline">{note}</span>
        ) : null}
        <StatusBadge granted={granted} status={status} />
      </span>
    </li>
  );
}

function StatusBadge({ granted, status }: { granted: boolean; status: GoogleConnectionStatus }) {
  const [label, className] = !granted
    ? ["未許可", "bg-warn-soft text-warn"]
    : status === "connected"
      ? ["連携中", "bg-ok-soft text-ok"]
      : status === "expired"
        ? ["連携切れ", "bg-warn-soft text-warn"]
        : status === "unavailable"
          ? ["確認できません", "bg-line text-muted"]
          : ["未連携", "bg-line text-muted"];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${className}`}>{label}</span>;
}

/** 連携に問題があるときの案内 */
function StatusMessage({
  status,
  gmail,
  calendar,
}: {
  status: GoogleConnectionStatus;
  gmail: boolean;
  calendar: boolean;
}) {
  let message: string | null = null;
  if (status === "expired" || status === "disconnected") {
    message =
      "Google との連携が切れています。ログアウトして、もう一度 Google でログインしてください。";
  } else if (status === "unavailable") {
    message =
      "Google に接続できず、連携の状態を確かめられませんでした。時間をおいて開き直してください。";
  } else if (!gmail || !calendar) {
    message =
      "許可されていない権限があります。ログアウトしてもう一度ログインし、Google の画面ですべての項目にチェックを入れてください。";
  }
  if (!message) return null;
  return (
    <p
      role="status"
      className="mt-3 rounded-xl bg-warn-soft px-4 py-3 text-xs leading-relaxed text-warn"
    >
      {message}
    </p>
  );
}

function MenuLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between px-5 py-4 text-sm font-medium transition-colors hover:bg-canvas md:px-6"
    >
      {children}
      <ChevronRightIcon className="size-4 text-muted" />
    </Link>
  );
}
