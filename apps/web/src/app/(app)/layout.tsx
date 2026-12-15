// ログイン後の画面の共通レイアウト（PC：左サイドバー／スマホ：下部タブ）
import { redirect } from "next/navigation";
import type { NavResponse } from "@job-hunt/shared";
import { auth } from "@/auth";
import { BottomTabs, Sidebar } from "@/components/app-nav";
import { getFromApi } from "@/lib/api";

/** メニューに出す件数など。読めなくても画面は出したいので、失敗したら null */
async function loadNav(): Promise<NavResponse | null> {
  try {
    return await getFromApi<NavResponse>("/api/nav");
  } catch (err) {
    console.warn("メニューの件数を読めませんでした", err);
    return null;
  }
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // ログインしていなければログイン画面へ。DB のセッションを見るので、ログアウト・期限切れもここで弾ける
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const nav = await loadNav();

  return (
    <div className="flex min-h-dvh">
      <Sidebar nav={nav} />
      <main className="min-w-0 flex-1 px-5 pt-6 pb-28 md:px-10 md:pt-8 md:pb-12">
        <div className="mx-auto max-w-4xl">{children}</div>
      </main>
      <BottomTabs nav={nav} />
    </div>
  );
}
