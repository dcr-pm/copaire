"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { buttonClass } from "@/components/ui/button";
import { Pip } from "@/components/pip";
import { TOUR_STEPS } from "@/lib/tour";

/** Remembered on this device only. Clearing site data shows the tour again. */
const KEY = "copaire.tour.v1";
const listeners = new Set<() => void>();

function readSeen(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "done";
  } catch {
    // Private windows and blocked storage: don't keep showing the tour.
    return true;
  }
}

function markSeen(): void {
  try {
    window.localStorage.setItem(KEY, "done");
  } catch {
    /* nothing to do */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * A short walk round the bottom bar, shown the first time someone opens Today on this
 * device. Skip it any time; replay it from Family or About.
 */
export function Tour({ replay = false }: { replay?: boolean }) {
  const seen = useSyncExternalStore(subscribe, readSeen, () => true);
  const [closed, setClosed] = useState(false);
  const [step, setStep] = useState(0);
  const open = !closed && (replay || !seen);

  // A replay link shouldn't replay again on refresh.
  useEffect(() => {
    if (replay) window.history.replaceState(null, "", "/today");
  }, [replay]);

  const close = useCallback(() => {
    markSeen();
    setClosed(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open) return null;
  const s = TOUR_STEPS[step];
  const last = step === TOUR_STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-20 print:hidden" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div className="absolute inset-0 bg-foreground/45 backdrop-blur-[2px]" onClick={close} aria-hidden="true" />

      {s.tab !== null ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto flex max-w-md pb-[env(safe-area-inset-bottom)]" aria-hidden="true">
          {TOUR_STEPS.filter((x) => x.tab !== null).map((x) => (
            <div key={x.tab} className="relative flex h-16 flex-1 items-center justify-center">
              {x.tab === s.tab ? (
                <>
                  <span className="pop-in absolute inset-1 rounded-2xl border-[3px] border-sun bg-surface/10" />
                  <span className="tour-arrow absolute -top-5 text-2xl text-sun">▼</span>
                </>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <div className="absolute inset-x-0 bottom-24 mx-auto max-w-md px-4 pb-[env(safe-area-inset-bottom)]">
        <div key={step} className="pop-in flex flex-col gap-3 rounded-3xl bg-surface p-5 shadow-xl">
          <div className="flex items-center gap-3">
            {s.tab === null ? <Pip mood={last ? "happy" : "hello"} size={52} /> : null}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-muted">
                {step + 1} of {TOUR_STEPS.length}
              </p>
              <h2 id="tour-title" className="text-xl leading-tight">
                {s.title}
              </h2>
            </div>
          </div>
          <p>{s.body}</p>
          {s.points ? (
            <ul className="flex flex-col gap-1 text-sm text-muted">
              {s.points.map((p) => (
                <li key={p} className="flex gap-2">
                  <span className="text-leaf" aria-hidden="true">
                    ●
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {TOUR_STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-all duration-300 ${i === step ? "w-5 bg-accent" : i < step ? "w-2 bg-accent/50" : "w-2 bg-border"}`}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {last ? (
              <button type="button" autoFocus className={buttonClass("primary", "flex-1")} onClick={close}>
                Start using Copaire
              </button>
            ) : (
              <button type="button" autoFocus className={buttonClass("primary", "flex-1")} onClick={() => setStep(step + 1)}>
                {step === 0 ? "Show me round" : "Next"}
              </button>
            )}
            {step > 0 ? (
              <button type="button" className={buttonClass("secondary")} onClick={() => setStep(step - 1)}>
                Back
              </button>
            ) : null}
          </div>
          {last ? (
            <Link href="/about" className="text-center text-sm font-bold text-accent" onClick={markSeen}>
              Read what Copaire is about
            </Link>
          ) : (
            <button type="button" className={buttonClass("quiet", "self-center text-sm")} onClick={close}>
              Skip the tour
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
