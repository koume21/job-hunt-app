import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "メール管理" };

export default function EmailsPage() {
  return (
    <>
      <PageHeader title="メール管理" />
      <ComingSoon phase="F3">Gmail の就活メールを新しい順に表示します。</ComingSoon>
    </>
  );
}
