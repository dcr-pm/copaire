"use client";

import { useActionState } from "react";
import { joinCircleAction, type JoinState } from "@/app/actions/circle";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function JoinForm({ token, name }: { token: string; name: string }) {
  const [state, action, pending] = useActionState<JoinState, FormData>(joinCircleAction, { error: null });
  return (
    <form action={action} className="flex flex-col gap-4" aria-busy={pending}>
      <input type="hidden" name="token" value={token} />
      <Field label="Your name" hint="This is how the family sees you in the circle.">
        <Input name="name" defaultValue={name} maxLength={50} autoComplete="name" required />
      </Field>
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Joining…" : "Join the circle"}
      </Button>
    </form>
  );
}
