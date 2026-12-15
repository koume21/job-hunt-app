// 画面を読み込んでいる間の表示（メニューはそのまま出す）
import { SkeletonBlock } from "@/components/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-label="読み込んでいます">
      <div className="flex items-start justify-between">
        <div>
          <SkeletonBlock className="h-3 w-24" />
          <SkeletonBlock className="mt-2 h-7 w-40" />
        </div>
        <SkeletonBlock className="size-10" />
      </div>
      <div className="mt-6 space-y-5">
        <SkeletonBlock className="h-40 w-full rounded-2xl" />
        <div className="grid gap-5 lg:grid-cols-2">
          <SkeletonBlock className="h-56 rounded-2xl" />
          <SkeletonBlock className="h-56 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
