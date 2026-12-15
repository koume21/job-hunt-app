// メール管理（docs/04-screens.md「メール管理画面（受信箱型）」、Figma「PC / メール管理」「SP / メール一覧」）
// PC は左に一覧・右に本文の 2 列。スマホは一覧（/emails）と本文（/emails/[id]）を別の画面にする。
// 一覧はレイアウトに置くので、メールを切り替えても一覧は読み込み直さない。
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import type { CompanyListResponse, EmailListResponse } from "@job-hunt/shared";
import { PageHeader } from "@/components/page-header";
import { ApiRequestError, getFromApi } from "@/lib/api";
import { CompanyChips } from "./company-chips";
import { EmailList } from "./email-list";
import { EmailPanes } from "./email-panes";

export const metadata: Metadata = { title: "メール管理" };

async function load(): Promise<[EmailListResponse, CompanyListResponse]> {
  try {
    return await Promise.all([
      getFromApi<EmailListResponse>("/api/emails"),
      getFromApi<CompanyListResponse>("/api/companies"),
    ]);
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) redirect("/login");
    throw err;
  }
}

export default async function EmailsLayout({ children }: LayoutProps<"/emails">) {
  const [firstPage, { items: companies }] = await load();

  return (
    <EmailPanes
      header={
        <PageHeader
          title="メール管理"
          description="就活に関係するメールだけを、新しい順に表示しています"
        />
      }
      chips={
        <Suspense>
          <CompanyChips companies={companies} />
        </Suspense>
      }
      list={
        <Suspense>
          <EmailList initial={firstPage} />
        </Suspense>
      }
    >
      {children}
    </EmailPanes>
  );
}
