// 項目を開いていないときの右側（PC だけ。スマホでは一覧だけを出す）
import type { Metadata } from "next";

export const metadata: Metadata = { title: "書類" };

export default function DocumentsPage() {
  return (
    <div className="grid min-h-80 place-items-center rounded-2xl border border-dashed border-line bg-white p-8">
      <p className="text-sm text-muted">左の項目を選ぶと、ここで文章を書けます</p>
    </div>
  );
}
