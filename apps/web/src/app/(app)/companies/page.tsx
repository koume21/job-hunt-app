import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "募集状況" };

export default function CompaniesPage() {
  return (
    <>
      <PageHeader title="募集状況" />
      <ComingSoon phase="F4・F5">
        エントリーした企業の選考状況・募集要項と、メールから見つけた締切の候補を表示します。
      </ComingSoon>
    </>
  );
}
