"use client";

// Service Worker（public/sw.js）を登録する。ホーム画面に追加したとき、オフラインの案内を出すため
import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((err: unknown) => {
      console.warn("Service Worker を登録できませんでした", err);
    });
  }, []);
  return null;
}
