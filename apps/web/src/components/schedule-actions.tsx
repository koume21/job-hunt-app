"use client";

// 予定・候補の操作（削除・修正・カレンダーに登録）。Figma「PC / 募集状況」の未確認の候補の右側
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { EmailCompany, ScheduleItem } from "@job-hunt/shared";
import { sendJson } from "@/lib/client-api";
import { ScheduleDialog } from "./schedule-dialog";

export function ScheduleActions({
  schedule,
  companies,
}: {
  schedule: ScheduleItem;
  companies: EmailCompany[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: "register" | "dismiss") {
    if (
      action === "dismiss" &&
      schedule.onCalendar &&
      !window.confirm("Google カレンダーの予定も削除します。よろしいですか？")
    ) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await sendJson("POST", `/api/schedules/${schedule.id}/${action}`);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => run("dismiss")}
          className="px-2 py-2 text-sm font-bold text-brand disabled:opacity-60"
        >
          削除
        </button>
        <ScheduleDialog
          mode="edit"
          schedule={schedule}
          companies={companies}
          triggerLabel="修正"
          triggerClassName="rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold"
        />
        {schedule.status === "pending" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => run("register")}
            className="rounded-xl bg-brand px-4 py-2 text-sm font-bold whitespace-nowrap text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
          >
            {pending ? "登録しています…" : "カレンダーに登録"}
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="max-w-72 text-right text-xs text-warn">
          {error}
        </p>
      ) : null}
    </div>
  );
}
