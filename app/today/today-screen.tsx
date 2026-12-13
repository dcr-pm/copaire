"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { markDoneAction } from "@/app/actions/today";
import { signOut } from "@/app/actions/auth";
import { Button, buttonClass } from "@/components/ui/button";
import { CheckIcon, ChevronIcon, RepeatIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { Garden } from "@/components/garden";
import { BadgeIcon, BadgeStrip, GoalRing, HowItWorks, JarStrip, Petals, goalLine } from "@/components/game";
import type { Game } from "@/lib/data/game";
import type { CirclePulse } from "@/lib/data/circle";
import { Pip } from "@/components/pip";
import { Tour } from "@/components/tour";
import { PlanGlyph } from "@/components/plan-glyph";
import type { Answer } from "@/lib/data/quick-answer";
import type { ThanksPulse } from "@/lib/data/rewards";
import { ThanksCards } from "./thanks-cards";
import { QuickAnswerBox } from "./quick-answer-box";
import type { ScreenData, ScreenItem } from "./screen-data";
import { QuickAdd } from "./quick-add";
import { UndoToast, type Toast } from "./undo-toast";

export function TodayScreen({
  data,
  game,
  circle,
  jar,
  thanks,
  query,
  answers,
  notice,
  tour,
}: {
  data: ScreenData;
  game: Game;
  circle: CirclePulse;
  /** Flowers in the signed-in parent's own reward jar. */
  jar: number;
  /** One treat the other parent earned to thank, and the newest thanks received. */
  thanks: ThanksPulse;
  /** What was typed in the quick answer box, and what it found. Null before a search. */
  query: string;
  answers: Answer[] | null;
  notice: string | null;
  /** Start the tour again, from "Replay the tour". */
  tour: boolean;
}) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [hopKey, setHopKey] = useState(0);

  // Show "Item added." and the like once, then drop it from the address so a refresh does not repeat it.
  useEffect(() => {
    if (notice) window.history.replaceState(null, "", "/today");
  }, [notice]);

  const showToast = useCallback((t: Omit<Toast, "key">) => {
    setError(null);
    setToast({ ...t, key: Date.now() });
    setHopKey((k) => k + 1);
  }, []);

  const left = data.items.filter((i) => !i.done && !i.skipped).length;
  const doneCount = data.items.filter((i) => i.done).length + data.alsoDone.length;
  const headline =
    data.items.length === 0
      ? "A quiet day so far"
      : left === 0
        ? "All done for today"
        : `${left} ${left === 1 ? "thing" : "things"} left today`;

  return (
    <>
      <Tour replay={tour} />
      <header className="flex items-center gap-3">
        <Pip mood={data.items.length > 0 && left === 0 ? "happy" : "idle"} size={56} hopKey={hopKey} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-snug text-muted">{data.dateLabel}</p>
          <h1 className="text-2xl leading-tight">{headline}</h1>
        </div>
        <Link href="/items/new" className={buttonClass("primary", "shrink-0 px-4 text-sm")}>
          Add item
        </Link>
      </header>

      <QuickAnswerBox query={query} answers={answers} />

      {game.garden.flowers < 5 ? <HowItWorks compact /> : null}

      {data.items.length > 0 && left === 0 ? (
        <section className="relative flex items-center gap-3 overflow-hidden rounded-3xl bg-accent-soft p-4">
          <Petals />
          <span className="flower-pop flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <CheckIcon />
          </span>
          <p className="leading-snug">
            <span className="font-bold">Day complete</span>
            <br />
            <span className="text-sm">Everything planned for today is handled. Nice teamwork.</span>
          </p>
        </section>
      ) : null}

      {notice ? <Notice>{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <section aria-labelledby="today-heading" className="flex flex-col gap-3">
        <h2 id="today-heading" className="sr-only">
          Today&apos;s items
        </h2>
        {data.items.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-3xl border-2 border-dashed border-border p-5">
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
          <h2 id="also-heading" className="text-lg">
            Also done today
          </h2>
          <ul className="flex flex-col divide-y divide-border rounded-3xl bg-surface">
            {data.alsoDone.map((c) => (
              <li key={c.id} className="flex items-start gap-3 px-4 py-3">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="font-bold">
                    {c.what}
                    {c.children ? <span className="font-normal text-muted"> · {c.children}</span> : null}
                  </span>
                  <span className="text-sm text-muted">
                    {c.by} at {c.at}
                    {c.note ? ` · ${c.note}` : ""}
                  </span>
                </div>
                <Link
                  href={`/log/${c.id}?from=/today`}
                  className="min-h-11 shrink-0 content-center px-1 text-sm font-bold text-accent"
                  aria-label={`Edit ${c.what}`}
                >
                  Edit
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="upcoming-heading" className="flex flex-col gap-2">
        <h2 id="upcoming-heading" className="text-lg">
          Coming up
        </h2>
        {data.upcoming.length === 0 ? (
          <p className="text-muted">Nothing else planned yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-3xl bg-surface">
            {data.upcoming.map((item) => (
              <li key={item.id}>
                <Link href={`/items/${item.id}`} className="flex items-baseline justify-between gap-3 px-4 py-3">
                <span className="flex flex-col">
                  <span className="font-bold">
                    {item.what}
                    {item.repeats ? <RepeatIcon className="ml-1.5 inline h-3.5 w-3.5 text-muted" /> : null}
                  </span>
                  <span className="text-sm text-muted">
                    {item.children} · {item.responsible}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-right text-sm text-muted">
                  <span>
                    {item.day}
                    <br />
                    {item.time}
                  </span>
                  <ChevronIcon className="h-4 w-4" />
                </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ThanksCards pulse={thanks} />

      <Link href="/plans" className="lift flex items-center gap-3 rounded-3xl bg-surface p-4">
        <PlanGlyph kind="holiday" size={40} />
        <span className="min-w-0 flex-1 leading-snug">
          <span className="font-bold">Plan a busy stretch</span>
          <br />
          <span className="text-sm text-muted">Holidays, back to school or handovers, ready to send to the other parent.</span>
        </span>
        <ChevronIcon className="h-5 w-5 shrink-0 text-muted" />
      </Link>

      <section aria-labelledby="extras-heading" className="flex flex-col gap-3 border-t-2 border-border pt-5">
        <h2 id="extras-heading" className="text-lg">
          Around the family
        </h2>
        {game.newToday.map((b) => (
          <section key={b.key} className="relative flex items-center gap-3 overflow-hidden rounded-3xl bg-goal-soft p-4">
            <Petals count={10} />
            <BadgeIcon badge={b} size={52} shine />
            <p className="leading-snug">
              <span className="text-sm font-bold text-goal">New badge</span>
              <br />
              <span className="font-bold">{b.title}</span>
              <br />
              <span className="text-sm text-muted">{b.how}</span>
            </p>
          </section>
        ))}

        <Garden
          done={doneCount}
          total={data.items.filter((i) => !i.skipped).length + data.alsoDone.length}
          level={game.garden}
        />

        <Link href="/circle" className="flex items-center gap-3 rounded-3xl bg-goal-soft px-4 py-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-lg font-extrabold text-goal">
            {circle.streak}
          </span>
          <span className="min-w-0 flex-1 leading-snug">
            <span className="font-bold">
              {circle.streak === 0 ? "Family circle" : `${circle.streak}-day family streak`}
            </span>
            <br />
            <span className="text-sm text-muted">
              {circle.members === 0
                ? "Invite a grandparent or sitter to cheer the family on."
                : circle.postsToday > 0
                  ? `${circle.postsToday} new ${circle.postsToday === 1 ? "post" : "posts"} today in the circle.`
                  : "See the feed, the challenge and today's drawing."}
            </span>
          </span>
          <ChevronIcon className="h-5 w-5 shrink-0 text-muted" />
        </Link>
      </section>

      <section aria-labelledby="mine-heading" className="flex flex-col gap-2">
        <h2 id="mine-heading" className="text-lg">
          Just for you
        </h2>
        <div className="grid grid-cols-[auto_1fr] items-center gap-3 rounded-3xl bg-surface p-4">
          <span className="text-goal">
            <GoalRing goal={game.goal} size={64} />
          </span>
          <p className="leading-snug">
            <span className="font-bold">Your weekly goal</span>
            <br />
            <span className="text-sm text-muted">{goalLine(game.goal)}</span>
          </p>
        </div>
        <BadgeStrip badges={game.badges} />
        <JarStrip balance={jar} />
        <p className="text-xs text-muted">
          Only you see your goal, badges and jar. The garden belongs to the whole family.
        </p>
      </section>

      <form action={signOut} className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>Signed in as {data.myName}</span>
        <Button variant="quiet" type="submit">
          Sign out
        </Button>
      </form>

      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 bg-gradient-to-t from-background via-background to-transparent px-5 pt-6 pb-3">
        <div className="mx-auto max-w-md">
          {toast ? (
            <UndoToast toast={toast} onClose={() => setToast(null)} onError={setError} />
          ) : (
            <Button
              variant="secondary"
              className="w-full border-dashed bg-background shadow-sm"
              onClick={() => setQuickAddOpen(true)}
            >
              + Did something else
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
      if (result.ok) onDone({ completionId: result.value, message: `${item.what} marked done. A flower grew.` });
      else onError(result.error);
    });

  return (
    <article className={`flex items-center gap-3 rounded-3xl p-3 ${item.done || item.skipped ? "bg-surface/70" : "bg-surface"}`}>
      <div
        className={`flex h-12 w-[4.5rem] shrink-0 items-center justify-center whitespace-nowrap rounded-2xl font-display text-sm font-semibold ${
          item.done ? "bg-accent-soft" : "bg-sun-soft"
        }`}
      >
        {item.time}
      </div>
      <Link
        href={`/items/${item.id}`}
        className="flex min-w-0 flex-1 flex-col"
      >
        <h3 className="flex items-center gap-1 text-base">
          <span className="truncate">{item.what}</span>
          {item.repeats ? (
            <span title={item.repeats}>
              <RepeatIcon className="ml-1.5 inline h-3.5 w-3.5 text-muted" />
              <span className="sr-only">, repeats {item.repeats.toLowerCase()}</span>
            </span>
          ) : null}
        </h3>
        <span className="text-sm text-muted">
          {[item.children, item.responsible].filter(Boolean).join(" · ")}
        </span>
        {item.note ? <span className="text-sm text-muted">{item.note}</span> : null}
        {item.done ? (
          <span className="text-sm font-bold text-accent">
            Done by {item.done.by === "You" ? "you" : item.done.by} at {item.done.at}
          </span>
        ) : null}
        <span className="text-sm font-bold text-accent">Edit or delete</span>
      </Link>
      {item.skipped ? (
        <span className="shrink-0 rounded-full bg-border/60 px-3 py-1.5 text-sm font-bold text-muted">Skipped</span>
      ) : item.done ? (
        <span className="flower-pop flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <CheckIcon />
          <span className="sr-only">Done</span>
        </span>
      ) : (
        <Button onClick={markDone} disabled={pending} className="shrink-0 px-4 text-sm">
          {pending ? "Saving…" : "Mark done"}
        </Button>
      )}
    </article>
  );
}
