// ログイン後の画面で、企業・メール・書類などが見つからないとき（notFound()）。メニューはそのまま出す
import { NotFoundMessage } from "@/components/not-found-message";

export default function AppNotFound() {
  return <NotFoundMessage />;
}
