"use client";

// AI がメールから見つけた企業名を、そのまま企業として追加する（追加すると同じ企業名のメール・候補が結びつく）
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { CompanyCreateRequest } from "@job-hunt/shared";
import { sendJson } from "@/lib/client-api";

export function AddGuessedCompany({ name }: { name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function add() {
    setError(null);
    const body: CompanyCreateRequest = { name };
    startTransition(async () => {
      const result = await sendJson("POST", "/api/companies", body);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.refresh();
    });
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={add}
        className="rounded-full border border-dashed border-brand px-2.5 py-0.5 text-xs font-bold text-brand disabled:opacity-60"
      >
        ＋「{name}」を企業に追加
      </button>
      {error ? (
        <span role="alert" className="text-xs text-warn">
          {error}
        </span>
      ) : null}
    </span>
  );
}
