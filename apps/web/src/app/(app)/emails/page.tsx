// メールを開いていないときの右側（PC だけ。スマホでは一覧だけを出す）
export default function EmailsPage() {
  return (
    <div className="grid min-h-80 place-items-center rounded-2xl border border-dashed border-line bg-white p-8">
      <p className="text-sm text-muted">メールを選ぶと、ここに本文を表示します</p>
    </div>
  );
}
