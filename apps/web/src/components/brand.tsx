import Link from "next/link";

/** アプリのロゴ（「就」のマーク＋アプリ名） */
export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-lg bg-brand text-sm font-bold text-white">
        就
      </span>
      <span className="text-[15px] font-bold tracking-wide">就活まとめ</span>
    </Link>
  );
}
