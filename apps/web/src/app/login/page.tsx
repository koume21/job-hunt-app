import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Brand } from "@/components/brand";
import { BuildingIcon, DocumentIcon, GoogleLogo, MailIcon } from "@/components/icons";
import { loginWithGoogle } from "./actions";

export const metadata: Metadata = { title: "ログイン" };

const FEATURES = [
  {
    icon: MailIcon,
    title: "メールから締切を見つける",
    body: "Gmail の就活メールから締切・選考日を見つけ、確認後に Google カレンダーへ登録します。",
  },
  {
    icon: BuildingIcon,
    title: "企業ごとの状況をまとめる",
    body: "選考状況、次の予定、募集要項を企業ごとに一覧で見られます。",
  },
  {
    icon: DocumentIcon,
    title: "書類を保存する",
    body: "自己 PR や志望動機を保存し、いつでもファイルに書き出せます。",
  },
];

/** 右側の画面イメージに出す見本の予定（実際のデータではない） */
const SAMPLE_SCHEDULES = [
  { day: "7", week: "月", title: "エントリーシート提出締切", company: "青葉商事", today: true },
  { day: "8", week: "火", title: "適性検査 受検期限", company: "みなと銀行", today: false },
  { day: "10", week: "木", title: "会社説明会", company: "山並食品", today: false },
];

/** Auth.js がログイン画面に戻すときの ?error= の値 → 表示する文 */
function errorMessage(error: string | undefined): string | null {
  if (!error) return null;
  if (error === "AccessDenied") return "ログインがキャンセルされました。もう一度お試しください。";
  return "ログインできませんでした。時間をおいてもう一度お試しください。";
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const session = await auth();
  if (session?.user) redirect("/");

  const { error } = await searchParams;
  const message = errorMessage(typeof error === "string" ? error : undefined);

  return (
    <div className="min-h-dvh bg-white md:grid md:grid-cols-[minmax(0,580px)_1fr] md:gap-4 md:p-4">
      <main className="flex flex-col px-6 pt-12 pb-10 md:px-12 md:py-10">
        <Brand href="/login" />

        <h1 className="mt-10 text-[28px] leading-snug font-bold md:text-[32px]">
          就活のメール、締切、書類を
          <br />
          ひとつの場所に。
        </h1>

        <ul className="mt-8 space-y-5">
          {FEATURES.map(({ icon: FeatureIcon, title, body }) => (
            <li key={title} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                <FeatureIcon className="size-5" />
              </span>
              <div>
                <p className="font-bold">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
              </div>
            </li>
          ))}
        </ul>

        {message ? (
          <p role="alert" className="mt-8 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
            {message}
          </p>
        ) : null}

        <form action={loginWithGoogle} className="mt-8">
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-brand px-5 py-3.5 font-bold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <span className="grid size-6 place-items-center rounded-full bg-white">
              <GoogleLogo className="size-4" />
            </span>
            Google でログイン
          </button>
        </form>
        <p className="mt-2 text-xs text-muted">初めての方も、このボタンから登録できます。</p>

        {/* Google の審査で求められる、権限を求める理由の説明 */}
        <section className="mt-8 rounded-2xl bg-canvas p-5">
          <h2 className="text-sm font-bold">ログインのとき、Google から 2 つの許可を求めます</h2>
          <dl className="mt-3 space-y-3 text-xs leading-relaxed text-muted">
            <div>
              <dt className="font-bold text-ink">Gmail の読み取り</dt>
              <dd>
                就活のメールから締切・選考日の候補を作るために使います。本文は暗号化して保存し、候補を見つけるために外部の
                AI へ送ります。メールの送信・削除はしません。
              </dd>
            </div>
            <div>
              <dt className="font-bold text-ink">Google カレンダーへの予定の追加</dt>
              <dd>「カレンダーに登録」を押した予定だけを追加します。</dd>
            </div>
          </dl>
        </section>

        <nav aria-label="規約" className="mt-8 flex gap-6 text-sm font-medium text-brand">
          <Link href="/terms" className="hover:underline">
            利用規約
          </Link>
          <Link href="/privacy" className="hover:underline">
            プライバシーポリシー
          </Link>
        </nav>
      </main>

      {/* 画面イメージ（PC のみ） */}
      <aside
        aria-hidden="true"
        className="hidden flex-col justify-center rounded-3xl bg-brand px-12 text-white md:flex"
      >
        <p className="text-[26px] leading-snug font-bold">
          メールの中の締切を、
          <br />
          もう見落とさない。
        </p>
        <div className="mt-8 max-w-md rounded-2xl bg-white p-5 text-ink shadow-lg">
          <p className="text-sm font-bold">これからの予定</p>
          <ul className="mt-3 space-y-2">
            {SAMPLE_SCHEDULES.map((item) => (
              <li key={item.title} className="flex items-center gap-3">
                <span
                  className={
                    item.today
                      ? "grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-white"
                      : "grid size-11 shrink-0 place-items-center rounded-xl bg-canvas"
                  }
                >
                  <span className="text-center text-base leading-none font-bold">
                    {item.day}
                    <span className="block text-[10px] font-normal opacity-70">{item.week}</span>
                  </span>
                </span>
                <span className="flex-1 text-sm">{item.title}</span>
                <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs text-brand">
                  {item.company}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-4 inline-flex w-fit items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm text-ink shadow-lg">
          <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs text-brand">
            新しい候補
          </span>
          千歳化学　12/14 予約締切
        </div>
      </aside>
    </div>
  );
}
