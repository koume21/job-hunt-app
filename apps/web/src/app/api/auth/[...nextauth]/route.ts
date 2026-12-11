// Auth.js のログイン・コールバック・ログアウトなど（/api/auth/*）。
// ここは Express に渡さず、Next.js で処理する（/api/[...path] より優先される）
import { handlers } from "@/auth";

export const { GET, POST } = handlers;
