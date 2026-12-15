// どの画面にも当たらない URL
import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import { NotFoundMessage } from "@/components/not-found-message";

export const metadata: Metadata = { title: "ページが見つかりません" };

export default function NotFound() {
  return (
    <main className="min-h-dvh px-5 py-8">
      <div className="mx-auto max-w-md">
        <Brand />
      </div>
      <NotFoundMessage />
    </main>
  );
}
