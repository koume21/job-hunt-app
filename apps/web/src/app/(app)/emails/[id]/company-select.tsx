"use client";

// メールに付ける企業を選び直す（AI の判定違いを直す。docs/07-api.md の PATCH /api/emails/:id）
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { EmailCompany, EmailUpdateRequest } from "@job-hunt/shared";
import { sendJson } from "@/lib/client-api";

export function CompanySelect({
  emailId,
  current,
  companies,
}: {
  emailId: string;
  current: EmailCompany | null;
  companies: EmailCompany[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(value: string) {
    setError(null);
    const body: EmailUpdateRequest = { companyId: value || null };
    startTransition(async () => {
      const result = await sendJson("PATCH", `/api/emails/${emailId}`, body);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div>
      <label className="flex items-center gap-2 text-xs text-muted">
        企業
        <select
          value={current?.id ?? ""}
          disabled={pending}
          onChange={(e) => handleChange(e.target.value)}
          className="max-w-56 rounded-lg border border-line bg-white px-2 py-1 text-xs font-bold text-ink disabled:opacity-60"
        >
          <option value="">（企業なし）</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-warn">
          {error}
        </p>
      ) : null}
    </div>
  );
}
