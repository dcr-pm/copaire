"use client";

import { useActionState, type ReactNode } from "react";
import { circleAction, type CircleFormState } from "@/app/actions/circle";
import { Notice } from "@/components/ui/notice";

/**
 * A small form on the circle screen. Each one shows its own result next to it.
 * The submit button's name="op" value says what to do.
 */
export function CircleForm({ children, className = "", quiet = false }: { children: ReactNode; className?: string; quiet?: boolean }) {
  const [state, action, pending] = useActionState<CircleFormState, FormData>(circleAction, { error: null, saved: null, key: 0 });
  return (
    <form action={action} className={`flex flex-col gap-3 ${className}`} aria-busy={pending}>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      {state.saved && !quiet ? <Notice key={state.key}>{state.saved}</Notice> : null}
    </form>
  );
}
