"use client";

// ログアウトボタン。押すと確認のダイアログを出し、OK のときだけログアウトする
import { useTransition } from "react";
import { ChevronRightIcon } from "@/components/icons";
import { logout } from "./actions";

export function LogoutButton() {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    if (!window.confirm("ログアウトしますか？")) return;
    startTransition(async () => {
      await logout();
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium text-red-600 transition-colors hover:bg-canvas disabled:opacity-60 md:px-6"
    >
      {pending ? "ログアウトしています…" : "ログアウト"}
      <ChevronRightIcon className="size-4 text-muted" />
    </button>
  );
}
