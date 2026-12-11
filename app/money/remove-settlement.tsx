"use client";

import { useState, useTransition } from "react";
import { removeSettlementAction } from "@/app/actions/money";

export function RemoveSettlement({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await removeSettlementAction(id);
            setError(r.ok ? null : r.error);
          })
        }
        className="min-h-11 px-2 text-sm font-bold text-accent"
      >
        {pending ? "Removing…" : "Remove"}
      </button>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </span>
  );
}
