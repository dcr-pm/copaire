"use client";

import { useActionState, useState } from "react";
import { joinByPlanAction, respondToPlanAction, type PlanJoinState, type RespondState } from "@/app/actions/plans";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

/** "Looks good" or "Ask for a change", with a short note. No account needed. */
export function RespondForm({
  token,
  sender,
  response,
  note,
}: {
  token: string;
  sender: string;
  response: "looks_good" | "change" | null;
  note: string | null;
}) {
  const [state, action, pending] = useActionState<RespondState, FormData>(respondToPlanAction, { error: null, saved: null });
  const [asking, setAsking] = useState(response === "change");
  return (
    <section aria-labelledby="respond-heading" className="flex flex-col gap-3 rounded-3xl bg-surface p-4">
      <h2 id="respond-heading" className="text-lg">
        Does this work for you?
      </h2>
      {response && !state.saved ? (
        <p className="text-sm text-muted">
          You answered: {response === "looks_good" ? "looks good" : `asked for a change${note ? ` ("${note}")` : ""}`}. You can
          change your answer.
        </p>
      ) : null}
      <form action={action} className="flex flex-col gap-3" aria-busy={pending}>
        <input type="hidden" name="token" value={token} />
        <fieldset disabled={pending} className="contents">
          {asking ? (
            <Field label={`What would you like to change?`} hint={`${sender} will see this on the plan.`}>
              <Textarea name="note" maxLength={300} defaultValue={note ?? ""} placeholder="Could the handover be on the 28th?" required />
            </Field>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {asking ? (
              <>
                <Button type="submit" name="response" value="change">
                  Send my note
                </Button>
                <Button type="button" variant="secondary" onClick={() => setAsking(false)}>
                  Back
                </Button>
              </>
            ) : (
              <>
                <Button type="submit" name="response" value="looks_good">
                  Looks good
                </Button>
                <Button type="button" variant="secondary" onClick={() => setAsking(true)}>
                  Ask for a change
                </Button>
              </>
            )}
          </div>
        </fieldset>
      </form>
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      {state.saved ? <Notice>{state.saved}</Notice> : null}
    </section>
  );
}

export function PlanJoinForm({ token, name }: { token: string; name: string }) {
  const [state, action, pending] = useActionState<PlanJoinState, FormData>(joinByPlanAction, { error: null });
  return (
    <form action={action} className="flex flex-col gap-3" aria-busy={pending}>
      <input type="hidden" name="token" value={token} />
      <fieldset disabled={pending} className="contents">
        <Field label="Your name" hint="How you show up to the other parent.">
          <Input name="name" maxLength={50} defaultValue={name} required autoComplete="given-name" />
        </Field>
        <Button type="submit">{pending ? "Joining…" : "Join the family"}</Button>
      </fieldset>
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
    </form>
  );
}
