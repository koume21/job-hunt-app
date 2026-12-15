"use client";

// 一覧と本文の並べ方。メールを開いているか（URL に ID があるか）で、スマホではどちらか一方だけを出す
import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

export function EmailPanes({
  header,
  chips,
  list,
  children,
}: {
  header: ReactNode;
  chips: ReactNode;
  list: ReactNode;
  children: ReactNode;
}) {
  const opened = useSelectedLayoutSegment() !== null;

  return (
    <>
      <div className={opened ? "hidden md:block" : undefined}>
        {header}
        <div className="mt-5">{chips}</div>
      </div>
      <div className="mt-6 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-start md:gap-5">
        <section
          aria-label="メール一覧"
          className={`${opened ? "hidden md:block" : ""} md:sticky md:top-8 md:max-h-[calc(100dvh-4rem)] md:overflow-y-auto md:rounded-2xl`}
        >
          {list}
        </section>
        <div className={opened ? undefined : "hidden md:block"}>{children}</div>
      </div>
    </>
  );
}
