"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { markOccurrenceDone, removeItem, skipOccurrence } from "@/app/actions/items";
import { Button, buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

export function ItemActions({
  occurrenceKey,
  done,
  skipped,
  repeats,
  returnTo,
  entryHref,
}: {
  occurrenceKey: string;
  done: boolean;
  skipped: boolean;
  repeats: boolean;
  returnTo: string;
  /** Your own log entry for this item, when you marked it done. */
  entryHref: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const run = (fn: () => Promise<{ ok: boolean; error?: string } | { ok: false; error: string }>) =>
    startTransition(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok && "error" in r && r.error) setError(r.error);
    });

  return (
    <section className="flex flex-col gap-3" aria-label="Actions">
      {error ? <Notice tone="error">{error}</Notice> : null}

      {!done ? (
        <Button disabled={pending} onClick={() => run(() => markOccurrenceDone(occurrenceKey))}>
          {pending ? "Saving…" : "Mark done"}
        </Button>
      ) : null}
      {!done ? (
        <Button variant="secondary" disabled={pending} onClick={() => run(() => skipOccurrence(occurrenceKey, !skipped))}>
          {skipped ? "Mark as planned again" : "Skip this one"}
        </Button>
      ) : entryHref ? (
        <Link href={entryHref} className={buttonClass("secondary")}>
          Change or delete the entry
        </Link>
      ) : (
        <p className="text-sm text-muted">Only the parent who marked this done can change its entry.</p>
      )}

      {!confirming ? (
        <Button variant="quiet" className="self-center text-danger" onClick={() => setConfirming(true)}>
          Delete item
        </Button>
      ) : (
        <div className="flex flex-col gap-2 rounded-3xl border-2 border-border bg-surface p-4">
          <p className="font-bold">{repeats ? "This item repeats. Delete:" : "Delete this item?"}</p>
          <p className="text-sm text-muted">
            {done
              ? "Its entry stays in the effort log. Delete the entry too if it didn't happen."
              : "Anything already done stays in the effort log."}
          </p>
          <Button variant="secondary" disabled={pending} onClick={() => run(() => removeItem(occurrenceKey, "one", returnTo))}>
            {repeats ? "This one only" : "Delete item"}
          </Button>
          {repeats ? (
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => run(() => removeItem(occurrenceKey, "future", returnTo))}
            >
              This and following ones
            </Button>
          ) : null}
          <Button variant="quiet" onClick={() => setConfirming(false)}>
            Keep it
          </Button>
        </div>
      )}
    </section>
  );
}
