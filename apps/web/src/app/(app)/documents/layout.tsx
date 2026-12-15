// 書類（docs/04-screens.md「書類の編集・確認画面」、Figma「PC / 書類」「SP / 書類」）。
// 左に項目の一覧、右に開いた項目の編集。スマホでは一覧と編集を別の画面にする
import { redirect } from "next/navigation";
import type { DocumentListResponse } from "@job-hunt/shared";
import { PageHeader } from "@/components/page-header";
import { ApiRequestError, getFromApi } from "@/lib/api";
import { DocumentList } from "./document-list";
import { DocumentPanes } from "./document-panes";

async function loadDocuments(): Promise<DocumentListResponse> {
  try {
    return await getFromApi<DocumentListResponse>("/api/documents");
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) redirect("/login");
    throw err;
  }
}

export default async function DocumentsLayout({ children }: LayoutProps<"/documents">) {
  const { items } = await loadDocuments();
  return (
    <DocumentPanes
      header={
        <PageHeader
          title="書類"
          description="自己 PR などの文章を保存し、文字数を確かめながら書けます"
        />
      }
      list={<DocumentList items={items} />}
    >
      {children}
    </DocumentPanes>
  );
}
