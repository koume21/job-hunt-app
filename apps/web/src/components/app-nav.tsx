"use client";

// メニュー（docs/04-screens.md「画面遷移」）：PC は左サイドバー、スマホは下部タブ。中身は同じ 4 つ
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { Brand } from "./brand";
import { BuildingIcon, DocumentIcon, HomeIcon, MailIcon } from "./icons";

interface NavItem {
  href: string;
  label: string;
  /** スマホの下部タブでの短い名前 */
  shortLabel: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "ホーム", shortLabel: "ホーム", icon: HomeIcon },
  { href: "/emails", label: "メール管理", shortLabel: "メール", icon: MailIcon },
  { href: "/companies", label: "募集状況", shortLabel: "募集状況", icon: BuildingIcon },
  { href: "/documents", label: "書類", shortLabel: "書類", icon: DocumentIcon },
];

function useIsActive() {
  const pathname = usePathname();
  return (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar() {
  const isActive = useIsActive();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-white px-4 py-6 md:flex">
      <div className="px-2">
        <Brand />
      </div>
      <nav aria-label="メニュー" className="mt-8">
        <ul className="space-y-1">
          {NAV_ITEMS.map(({ href, label, icon: NavIcon }) => {
            const active = isActive(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                    active
                      ? "bg-brand-soft font-bold text-brand"
                      : "text-muted hover:bg-canvas hover:text-ink"
                  }`}
                >
                  <NavIcon className="size-5" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}

export function BottomTabs() {
  const isActive = useIsActive();
  return (
    <nav
      aria-label="メニュー"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map(({ href, shortLabel, icon: NavIcon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] ${
                  active ? "font-bold text-brand" : "text-muted"
                }`}
              >
                <NavIcon className="size-6" />
                {shortLabel}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
