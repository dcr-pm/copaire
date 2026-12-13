"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { planAction, type PlanPageState } from "@/app/actions/plans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

const noSubscribe = () => () => {};
const START: PlanPageState = { error: null, saved: null, link: null, key: 0 };

type LinkRow = { id: string; open: boolean; joined: boolean; allowJoin: boolean; label: string };

/** Send the plan to the other parent: a link that opens this plan only, no account needed. */
export function ShareForm({
  planId,
  canInvite,
  inviteName,
  links,
}: {
  planId: string;
  /** False once the other parent has their own account. */
  canInvite: boolean;
  /** The other parent's name, when it was added under Family. */
  inviteName: string | null;
  links: LinkRow[];
}) {
  const [state, action, pending] = useActionState<PlanPageState, FormData>(planAction, START);
  const [copied, setCopied] = useState<string | null>(null);
  const canShare = useSyncExternalStore(noSubscribe, () => "share" in navigator, () => false);

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(link);
    } catch {
      setCopied(null);
    }
  }
  async function share(link: string) {
    try {
      await navigator.share({ title: "A plan for the children", text: "Here's the plan. Have a look and tell me if it works.", url: link });
    } catch {
      // Closed the share sheet. The link is still on screen.
    }
  }

  return (
    <section aria-labelledby="share-heading" className="flex flex-col gap-3 rounded-3xl bg-goal-soft p-4">
      <h2 id="share-heading" className="text-lg">
        Send to the other parent
      </h2>
      <p className="text-sm">
        They can open it without an account, then tell you it looks good or ask for a change. The link opens this plan
        only and stops working after 30 days.
      </p>
      <form action={action} className="flex flex-col gap-3" aria-busy={pending}>
        <input type="hidden" name="plan" value={planId} />
        <fieldset disabled={pending} className="contents">
          {canInvite ? (
            <label className="flex items-start gap-3 rounded-2xl bg-surface p-3">
              <input type="checkbox" name="allowJoin" className="mt-1 h-5 w-5 accent-[var(--accent)]" />
              <span className="text-sm leading-snug">
                <span className="font-bold">Let them join Copaire from this link</span>
                <br />
                <span className="text-muted">
                  Once only{inviteName ? `, as ${inviteName}` : ""}. Joining gives them the family&apos;s calendar and log, so
                  send it only to them.
                </span>
              </span>
            </label>
          ) : null}
          <Button type="submit" name="op" value="link" className="self-start">
            {pending ? "Making link…" : "Make a link"}
          </Button>
        </fieldset>
      </form>

      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      {state.saved && !state.link ? <Notice key={state.key}>{state.saved}</Notice> : null}
      {state.link ? (
        <div className="pop-in flex flex-col gap-2 rounded-2xl bg-surface p-3">
          <p className="text-sm font-bold">{state.saved} You won&apos;t see this link again.</p>
          <Input readOnly value={state.link} aria-label="Plan link" onFocus={(e) => e.currentTarget.select()} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => copy(state.link!)}>
              {copied === state.link ? "Copied" : "Copy link"}
            </Button>
            {canShare ? (
              <Button type="button" variant="secondary" onClick={() => share(state.link!)}>
                Share link
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {links.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {links.map((l) => (
            <li key={l.id} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 text-muted">
                {l.label}
                {l.joined ? " · they joined" : l.allowJoin ? " · can join" : ""}
              </span>
              {l.open ? (
                <form action={action}>
                  <input type="hidden" name="plan" value={planId} />
                  <Button variant="quiet" type="submit" name="op" value={`revoke:${l.id}`} className="text-sm">
                    Switch off
                  </Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function PlanActions({ planId }: { planId: string }) {
  const [state, action, pending] = useActionState<PlanPageState, FormData>(planAction, START);
  return (
    <details className="rounded-3xl border-2 border-border p-4">
      <summary className="min-h-11 cursor-pointer content-center font-bold text-danger">Delete this plan</summary>
      <form action={action} className="flex flex-col gap-3 pt-2" aria-busy={pending}>
        <input type="hidden" name="plan" value={planId} />
        <p className="text-sm">This removes the plan and every item it added. Anything already marked done stays in the log.</p>
        <Button type="submit" variant="secondary" name="op" value="delete" disabled={pending} className="self-start">
          Delete plan and its items
        </Button>
        {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      </form>
    </details>
  );
}
