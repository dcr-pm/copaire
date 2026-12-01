"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { completeSetup, type SetupState } from "@/app/actions/setup";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function SetupForm() {
  const [state, action, pending] = useActionState<SetupState, FormData>(completeSetup, { error: null });
  const [childRows, setChildRows] = useState([0]);
  const nextId = useRef(1);
  const tzRef = useRef<HTMLInputElement>(null);

  // The family's time zone comes from this device. Toronto is the fallback.
  useEffect(() => {
    if (tzRef.current) tzRef.current.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
  }, []);

  return (
    <form action={action} className="flex flex-col gap-6">
      <input ref={tzRef} type="hidden" name="timeZone" defaultValue="" />
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}

      <Field label="Your name" hint="Shown next to the things you do.">
        <Input name="displayName" autoComplete="given-name" required maxLength={50} />
      </Field>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 font-medium">Your children</legend>
        <p className="-mt-1 text-sm text-muted">A first name or nickname is all we need.</p>
        {childRows.map((id, index) => (
          <div key={id} className="flex gap-2">
            <Input
              name="child"
              aria-label={`Child ${index + 1}`}
              required={index === 0}
              maxLength={40}
              autoComplete="off"
            />
            {childRows.length > 1 ? (
              <Button
                type="button"
                variant="secondary"
                aria-label={`Remove child ${index + 1}`}
                onClick={() => setChildRows((rows) => rows.filter((r) => r !== id))}
              >
                Remove
              </Button>
            ) : null}
          </div>
        ))}
        <Button
          type="button"
          variant="quiet"
          className="self-start"
          onClick={() => setChildRows((rows) => [...rows, nextId.current++])}
        >
          Add another child
        </Button>
      </fieldset>

      <Field
        label="Other parent (optional)"
        hint="Lets you assign items to them. This does not invite them or create an account."
      >
        <Input name="otherParentName" maxLength={50} autoComplete="off" />
      </Field>

      <Button type="submit" disabled={pending}>
        {pending ? "Setting up…" : "Finish setup"}
      </Button>
    </form>
  );
}
