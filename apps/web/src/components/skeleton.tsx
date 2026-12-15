// 読み込み中の仮の表示（形だけのグレーの箱）
export function SkeletonBlock({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-line/70 ${className}`} />;
}

/** 右側のパネル（メール本文・文章の編集）の読み込み中 */
export function PaneSkeleton() {
  return (
    <div
      role="status"
      aria-label="読み込んでいます"
      className="rounded-2xl border border-line bg-white p-5 md:p-6"
    >
      <SkeletonBlock className="h-6 w-2/3" />
      <SkeletonBlock className="mt-3 h-4 w-1/3" />
      <div className="mt-6 space-y-3">
        <SkeletonBlock className="h-4 w-full" />
        <SkeletonBlock className="h-4 w-11/12" />
        <SkeletonBlock className="h-4 w-4/5" />
        <SkeletonBlock className="h-4 w-2/3" />
      </div>
    </div>
  );
}
