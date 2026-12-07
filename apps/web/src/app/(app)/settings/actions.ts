"use server";

import { signOut } from "@/auth";

/** ログアウト（DB のセッションを消して、ログイン画面へ） */
export async function logout() {
  await signOut({ redirectTo: "/login" });
}
