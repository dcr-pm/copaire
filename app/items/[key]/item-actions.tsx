"use client";

import { useState, useTransition } from "react";
import { markOccurrenceDone, removeItem, skipOccurrence } from "@/app/actions/items";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

export function ItemActions({
  occurrenceKey,
  done,
  skipped,
  repeats,
  returnTo,
}: {
  occurrenceKey: string;
  done: boolean;
  skipped: boolean;
  repeats: boolean;
  returnTo: string;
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
      ) : (
        <p className="text-sm text-muted">To undo a done item, remove its entry in the effort log.</p>
      )}

      {!confirming ? (
        <Button variant="quiet" className="self-center text-danger" onClick={() => setConfirming(true)}>
          Remove from calendar
        </Button>
      ) : (
        <div className="flex flex-col gap-2 rounded-3xl border-2 border-border bg-surface p-4">
          <p className="font-bold">{repeats ? "Remove which ones?" : "Remove this item?"}</p>
          <p className="text-sm text-muted">Anything already done stays in the effort log.</p>
          <Button variant="secondary" disabled={pending} onClick={() => run(() => removeItem(occurrenceKey, "one", returnTo))}>
            {repeats ? "Remove this one" : "Remove item"}
          </Button>
          {repeats ? (
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => run(() => removeItem(occurrenceKey, "future", returnTo))}
            >
              Remove this and future ones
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
