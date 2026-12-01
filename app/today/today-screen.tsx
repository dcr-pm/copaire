"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { markDoneAction } from "@/app/actions/today";
import { signOut } from "@/app/actions/auth";
import { Button, buttonClass } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import type { ScreenData, ScreenItem } from "./screen-data";
import { QuickAdd } from "./quick-add";
import { UndoToast, type Toast } from "./undo-toast";

export function TodayScreen({ data, justAdded }: { data: ScreenData; justAdded: boolean }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  // Show "Item added." once, then drop it from the address so a refresh does not repeat it.
  useEffect(() => {
    if (justAdded) window.history.replaceState(null, "", "/today");
  }, [justAdded]);

  const showToast = useCallback((t: Omit<Toast, "key">) => {
    setError(null);
    setToast({ ...t, key: Date.now() });
  }, []);

  return (
    <>
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Today</h1>
          <p className="text-muted">{data.dateLabel}</p>
        </div>
        <Link href="/items/new" className={buttonClass("secondary", "shrink-0")}>
          Add item
        </Link>
      </header>

      {justAdded ? <Notice>Item added.</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <section aria-labelledby="today-heading" className="flex flex-col gap-3">
        <h2 id="today-heading" className="sr-only">
          Today&apos;s items
        </h2>
        {data.items.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border p-5">
            <p className="font-medium">Nothing planned for today.</p>
            <p className="text-muted">Add a pick-up, a meal or an activity, and it will show up here.</p>
            <Link href="/items/new" className={buttonClass("primary")}>
              Add item
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {data.items.map((item) => (
              <li key={item.id}>
                <ItemCard item={item} onDone={showToast} onError={setError} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.alsoDone.length > 0 ? (
        <section aria-labelledby="also-heading" className="flex flex-col gap-2">
          <h2 id="also-heading" className="text-lg font-semibold">
            Also done today
          </h2>
          <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-surface">
            {data.alsoDone.map((c) => (
              <li key={c.id} className="flex flex-col px-4 py-3">
                <span className="font-medium">
                  {c.what}
                  {c.children ? <span className="font-normal text-muted"> · {c.children}</span> : null}
                </span>
                <span className="text-sm text-muted">
                  {c.by} at {c.at}
                  {c.note ? ` · ${c.note}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="upcoming-heading" className="flex flex-col gap-2">
        <h2 id="upcoming-heading" className="text-lg font-semibold">
          Coming up
        </h2>
        {data.upcoming.length === 0 ? (
          <p className="text-muted">Nothing else planned yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-surface">
            {data.upcoming.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-3 px-4 py-3">
                <span className="flex flex-col">
                  <span className="font-medium">{item.what}</span>
                  <span className="text-sm text-muted">
                    {item.children} · {item.responsible}
                  </span>
                </span>
                <span className="shrink-0 text-right text-sm text-muted">
                  {item.day}
                  <br />
                  {item.time}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action={signOut} className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>Signed in as {data.myName}</span>
        <Button variant="quiet" type="submit">
          Sign out
        </Button>
      </form>

      <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-background via-background to-transparent px-5 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md">
          {toast ? (
            <UndoToast toast={toast} onClose={() => setToast(null)} onError={setError} />
          ) : (
            <Button variant="secondary" className="w-full shadow-sm" onClick={() => setQuickAddOpen(true)}>
              Did something else
            </Button>
          )}
        </div>
      </div>

      {quickAddOpen ? (
        <QuickAdd
          kids={data.children}
          onClose={() => setQuickAddOpen(false)}
          onSaved={(t) => {
            setQuickAddOpen(false);
            showToast(t);
          }}
          onError={setError}
        />
      ) : null}
    </>
  );
}

function ItemCard({
  item,
  onDone,
  onError,
}: {
  item: ScreenItem;
  onDone: (t: Omit<Toast, "key">) => void;
  onError: (message: string | null) => void;
}) {
  const [pending, startTransition] = useTransition();

  const markDone = () =>
    startTransition(async () => {
      const result = await markDoneAction(item.id);
      if (result.ok) onDone({ completionId: result.value, message: `${item.what} marked done` });
      else onError(result.error);
    });

  return (
    <article
      className={`flex flex-col gap-3 rounded-2xl border p-4 ${
        item.done ? "border-accent/30 bg-accent-soft" : "border-border bg-surface"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-sm font-medium text-muted">{item.time}</span>
          <h3 className="text-lg font-semibold">{item.what}</h3>
          <span className="text-muted">{item.children}</span>
        </div>
        <span className="rounded-full border border-border bg-background px-3 py-1 text-sm">{item.responsible}</span>
      </div>
      {item.note ? <p className="text-sm text-muted">{item.note}</p> : null}
      {item.done ? (
        <p className="flex items-center gap-2 font-medium text-accent">
          <CheckIcon />
          Done by {item.done.by === "You" ? "you" : item.done.by} at {item.done.at}
        </p>
      ) : (
        <Button onClick={markDone} disabled={pending} className="min-h-14 w-full text-lg">
          {pending ? "Saving…" : "Mark done"}
        </Button>
      )}
    </article>
  );
}
