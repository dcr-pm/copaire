"use client";

import { useActionState } from "react";
import { signInAsGuest, type GuestState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/** Testing aid: one tap into the app without an email. Shown only when guest sign-in is switched on. */
export function GuestSignIn() {
  const [state, action, pending] = useActionState<GuestState, FormData>(signInAsGuest, { error: null });
  return (
    <form action={action} className="flex flex-col gap-2">
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      <Button type="submit" variant="secondary" disabled={pending} className="w-full">
        {pending ? "Opening…" : "Try it without email"}
      </Button>
      <p className="text-sm text-muted">
        For testing. Your family is kept in this browser only, and is lost if you sign out or clear your browser.
      </p>
    </form>
  );
}
