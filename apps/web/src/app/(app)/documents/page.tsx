import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "書類" };

export default function DocumentsPage() {
  return (
    <>
      <PageHeader title="書類" />
      <ComingSoon phase="F6">
        自己 PR・志望動機などの文章と、履歴書などのファイルを保存します。
      </ComingSoon>
    </>
  );
}
