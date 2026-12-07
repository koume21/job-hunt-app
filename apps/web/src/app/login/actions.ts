"use server";

import { signIn } from "@/auth";

/** Google のログイン画面へ。ログインできたらホームへ戻る（初回はそのまま登録される） */
export async function loginWithGoogle() {
  await signIn("google", { redirectTo: "/" });
}
