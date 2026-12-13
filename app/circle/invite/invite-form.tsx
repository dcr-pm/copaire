"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { createInviteAction, type InviteState } from "@/app/actions/circle";
import { CIRCLE_KINDS } from "@/lib/circle";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

const noSubscribe = () => () => {};

export function InviteForm() {
  const [state, action, pending] = useActionState<InviteState, FormData>(createInviteAction, {
    error: null,
    link: null,
    label: null,
  });
  const [copied, setCopied] = useState<string | null>(null);
  // The share sheet exists on phones only. False on the server, so the first render matches.
  const canShare = useSyncExternalStore(
    noSubscribe,
    () => "share" in navigator,
    () => false,
  );

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(link);
    } catch {
      setCopied(null);
    }
  }

  async function share(link: string, label: string) {
    try {
      await navigator.share({ title: "Join our family circle on Copaire", text: `${label}, join our family circle on Copaire.`, url: link });
    } catch {
      // Closed the share sheet, or sharing is not available. The link is still on screen.
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-4 rounded-3xl bg-surface p-4" aria-busy={pending}>
        <fieldset disabled={pending} className="contents">
          <Field label="Their name" hint="This is how they show up in the circle. They can change it when they join.">
            <Input name="name" maxLength={50} placeholder="Grandma Jo" autoComplete="off" required />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 font-bold">Who are they to your family?</legend>
            <div className="grid grid-cols-2 gap-2">
              {CIRCLE_KINDS.map((k, i) => (
                <label key={k.key} className="flex min-h-12 items-center gap-2 rounded-2xl border-2 border-border px-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
                  <input type="radio" name="kind" value={k.key} defaultChecked={i === 0} className="accent-[var(--accent)]" />
                  <span className="font-bold">{k.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Button type="submit">{pending ? "Making link…" : "Make invite link"}</Button>
        </fieldset>
      </form>

      {state.error ? <Notice tone="error">{state.error}</Notice> : null}

      {state.link ? (
        <section aria-label="Invite link" className="flex flex-col gap-3 rounded-3xl bg-accent-soft p-4">
          <p className="font-bold">Send this link to {state.label}</p>
          <p className="text-sm">
            It works once and lasts 7 days. Anyone with the link can join, so send it only to them. You won&apos;t see this link
            again.
          </p>
          <Input readOnly value={state.link} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => copy(state.link!)}>
              {copied === state.link ? "Copied" : "Copy link"}
            </Button>
            {canShare ? (
              <Button type="button" variant="secondary" onClick={() => share(state.link!, state.label ?? "")}>
                Share link
              </Button>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
