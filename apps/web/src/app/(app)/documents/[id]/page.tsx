// 項目の編集（Figma「PC / 書類」の右、「SP / 書類の編集」）
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { DocumentItem, DocumentListResponse } from "@job-hunt/shared";
import { ApiRequestError, getFromApi } from "@/lib/api";
import { DocumentEditor } from "./document-editor";

const loadDocument = cache(async (id: string): Promise<DocumentItem> => {
  let list: DocumentListResponse;
  try {
    list = await getFromApi<DocumentListResponse>("/api/documents");
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) redirect("/login");
    throw err;
  }
  const doc = list.items.find((d) => d.id === id);
  if (!doc) notFound();
  return doc;
});

export async function generateMetadata({
  params,
}: PageProps<"/documents/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: (await loadDocument(id)).title };
}

export default async function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  const { id } = await params;
  const doc = await loadDocument(id);
  // 別の項目に移ったら、入力中の状態を作り直す
  return <DocumentEditor key={doc.id} doc={doc} />;
}
