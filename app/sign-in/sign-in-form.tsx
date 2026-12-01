"use client";

import { useActionState } from "react";
import { sendMagicLink, type SignInState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function SignInForm({ linkError }: { linkError: boolean }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(sendMagicLink, { status: "idle" });

  if (state.status === "sent") {
    return (
      <div className="flex flex-col gap-4">
        <Notice>
          We sent a sign-in link to <strong>{state.email}</strong>. Open it on this device to continue. It can
          take a minute to arrive, so check your spam folder too.
        </Notice>
        <form action={action}>
          <input type="hidden" name="email" value={state.email} />
          <Button variant="quiet" disabled={pending}>
            {pending ? "Sending…" : "Send the link again"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      {linkError && state.status === "idle" ? (
        <Notice tone="error">That sign-in link has expired or was already used. Enter your email to get a new one.</Notice>
      ) : null}
      {state.status === "error" ? <Notice tone="error">{state.error}</Notice> : null}
      <Field label="Email">
        <Input name="email" type="email" autoComplete="email" inputMode="email" required placeholder="name@example.com" />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send sign-in link"}
      </Button>
    </form>
  );
}
