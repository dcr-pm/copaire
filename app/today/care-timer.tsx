"use client";

import { useEffect, useState, useTransition } from "react";
import { discardCareAction, startCareAction, stopCareAction } from "@/app/actions/care";
import { formatDuration } from "@/lib/care";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

export type CareTimerData = {
  running: { id: string; startedAt: string; startedLabel: string; children: string } | null;
  /** Your own total this week, private to you. */
  weekLabel: string;
};

/** The optional care time timer (CARE-1). Start and end times come from the server. */
export function CareTimer({ data, kids }: { data: CareTimerData; kids: { id: string; name: string }[] }) {
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<string[]>(kids.length === 1 ? [kids[0].id] : []);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!data.running) return;
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [data.running]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) {
        setError(null);
        after?.();
      } else setError(r.error ?? "Something went wrong.");
    });

  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-surface p-4" aria-labelledby="care-heading">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="care-heading" className="text-base">
          Care time
        </h2>
        <span className="text-xs font-bold text-muted">This week: {data.weekLabel}</span>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {data.running ? (
        <>
          <p className="text-sm">
            <span className="font-extrabold">
              Running · {formatDuration((now - new Date(data.running.startedAt).getTime()) / 60_000)}
            </span>
            <span className="text-muted">
              {" "}
              · since {data.running.startedLabel}
              {data.running.children ? ` · ${data.running.children}` : ""}
            </span>
          </p>
          <div className="flex items-center gap-2">
            <Button className="flex-1" disabled={pending} onClick={() => run(() => stopCareAction(data.running!.id))}>
              {pending ? "Saving…" : "Stop timer"}
            </Button>
            <Button variant="quiet" disabled={pending} onClick={() => run(() => discardCareAction(data.running!.id))}>
              Discard
            </Button>
          </div>
        </>
      ) : picking ? (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-bold">Who are you with?</legend>
            <div className="flex flex-wrap gap-2">
              {kids.map((k) => {
                const on = chosen.includes(k.id);
                return (
                  <button
                    key={k.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setChosen((c) => (on ? c.filter((x) => x !== k.id) : [...c, k.id]))}
                    className={`min-h-11 rounded-2xl border-2 px-4 font-bold ${on ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}
                  >
                    {k.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex items-center gap-2">
            <Button
              className="flex-1"
              disabled={pending || chosen.length === 0}
              onClick={() => run(() => startCareAction(chosen), () => setPicking(false))}
            >
              {pending ? "Starting…" : "Start timer"}
            </Button>
            <Button variant="quiet" onClick={() => setPicking(false)}>
              Cancel
            </Button>
          </div>
        </>
      ) : (
        <Button variant="secondary" onClick={() => setPicking(true)}>
          Start care time
        </Button>
      )}
      <p className="text-xs text-muted">Optional. Your total is yours alone; each session goes in the effort log.</p>
    </section>
  );
}
