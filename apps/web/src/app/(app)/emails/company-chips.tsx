"use client";

// 企業での絞り込み（Figma「PC / メール管理」上部のチップ）。選んだ企業は URL の ?company= に入れる
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { CompanyListItem } from "@job-hunt/shared";

export function CompanyChips({ companies }: { companies: Pick<CompanyListItem, "id" | "name">[] }) {
  const active = useSearchParams().get("company");
  if (companies.length === 0) return null;

  const chip = (href: string, label: string, selected: boolean, key: string) => (
    <Link
      key={key}
      href={href}
      scroll={false}
      aria-current={selected ? "true" : undefined}
      className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-bold whitespace-nowrap transition-colors ${
        selected ? "border-ink bg-ink text-white" : "border-line bg-white hover:bg-canvas"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <nav aria-label="企業で絞り込む" className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
      <div className="flex gap-2 pb-1">
        {chip("/emails", "すべて", active === null, "all")}
        {companies.map((c) => chip(`/emails?company=${c.id}`, c.name, active === c.id, c.id))}
      </div>
    </nav>
  );
}
