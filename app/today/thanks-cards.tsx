"use client";

import { useActionState, useState } from "react";
import { thanksAction, type ThanksState } from "@/app/actions/rewards";
import type { ThanksPulse } from "@/lib/data/rewards";
import { Petals } from "@/components/game";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

/**
 * Thank-yous between parents, one at a time. "Sam earned a lie-in" with Say thanks, or turn
 * the thanks into a gift. And the newest thanks someone sent you. No totals, no comparing.
 */
export function ThanksCards({ pulse }: { pulse: ThanksPulse }) {
  const [state, action, pending] = useActionState<ThanksState, FormData>(thanksAction, { error: null, sent: null });
  const [gifting, setGifting] = useState(false);
  const t = pulse.toGive;

  return (
    <>
      {state.sent ? <Notice>{state.sent}</Notice> : null}
      {t ? (
        <section aria-labelledby="thank-heading" className="rise-in relative flex flex-col gap-3 overflow-hidden rounded-3xl bg-sun-soft p-4">
          <div>
            <p className="text-sm font-bold text-on-sun">A treat, earned</p>
            <h2 id="thank-heading" className="text-xl leading-tight text-on-sun">
              {t.earnedBy} earned {lowerFirst(t.title)}
            </h2>
            <p className="text-sm text-on-sun">For all the care they&apos;ve logged. Let them know you noticed.</p>
          </div>
          <form action={action} className="flex flex-col gap-3" aria-busy={pending}>
            <input type="hidden" name="claim" value={t.claimId} />
            <fieldset disabled={pending} className="contents">
              {gifting ? (
                <Field label="Your gift" hint="Something you'll do for them. Optional, and up to 120 characters.">
                  <Input name="gift" maxLength={120} placeholder="I'll take the morning so you can sleep in" required />
                </Field>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button type="submit">{gifting ? "Send the gift" : "Say thanks"}</Button>
                <Button type="button" variant="secondary" onClick={() => setGifting(!gifting)}>
                  {gifting ? "Just say thanks" : "Make it a gift"}
                </Button>
              </div>
            </fieldset>
          </form>
          {state.error ? <Notice tone="error">{state.error}</Notice> : null}
        </section>
      ) : null}

      {pulse.received ? (
        <section aria-label="Thanks for you" className="rise-in relative flex flex-col gap-1 overflow-hidden rounded-3xl bg-goal-soft p-4">
          <Petals count={8} />
          <p className="text-sm font-bold text-goal">
            {pulse.received.gift ? `A gift from ${pulse.received.from}` : `${pulse.received.from} said thanks`}
          </p>
          <p className="font-bold leading-snug">
            {pulse.received.gift ? <>&ldquo;{pulse.received.gift}&rdquo;</> : <>For {lowerFirst(pulse.received.title)}. Enjoy it.</>}
          </p>
          {pulse.received.gift ? <p className="text-sm text-muted">With your {lowerFirst(pulse.received.title)}.</p> : null}
        </section>
      ) : null}
    </>
  );
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}
