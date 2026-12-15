"use client";

// 一覧と編集の並べ方。項目を開いているか（URL に ID があるか）で、スマホではどちらか一方だけを出す
import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

export function DocumentPanes({
  header,
  list,
  children,
}: {
  header: ReactNode;
  list: ReactNode;
  children: ReactNode;
}) {
  const opened = useSelectedLayoutSegment() !== null;

  return (
    <>
      <div className={opened ? "hidden md:block" : undefined}>{header}</div>
      <div className="mt-6 md:grid md:grid-cols-[14rem_minmax(0,1fr)] md:items-start md:gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav
          aria-label="文章の項目"
          className={`${opened ? "hidden md:block" : ""} md:sticky md:top-8`}
        >
          {list}
        </nav>
        <div className={opened ? undefined : "hidden md:block"}>{children}</div>
      </div>
    </>
  );
}
