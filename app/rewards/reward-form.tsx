"use client";

import { useActionState, type ReactNode } from "react";
import { rewardAction, type RewardFormState } from "@/app/actions/rewards";
import { Notice } from "@/components/ui/notice";

/** A small form on the rewards screen. Problems show next to it; success returns to the screen. */
export function RewardForm({ children, className = "" }: { children: ReactNode; className?: string }) {
  const [state, action, pending] = useActionState<RewardFormState, FormData>(rewardAction, { error: null, key: 0 });
  return (
    <form action={action} className={`flex flex-col gap-3 ${className}`} aria-busy={pending}>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
    </form>
  );
}
