import { auth } from "@/auth";
import { ComingSoon, PageHeader } from "@/components/page-header";

export default async function HomePage() {
  const session = await auth();
  const name = session?.user?.name;
  return (
    <>
      <PageHeader title={name ? `${name} さん、こんにちは` : "こんにちは"} />
      <ComingSoon phase="F7">近い締切・選考の予定や、選考の進み具合をここに表示します。</ComingSoon>
    </>
  );
}
