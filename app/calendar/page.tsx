import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PlanGlyph } from "@/components/plan-glyph";
import { redirect } from "next/navigation";
import { categoryLabel } from "@/lib/categories";
import { getHousehold } from "@/lib/data/household";
import { loadOccurrences } from "@/lib/data/occurrences";
import type { Occurrence } from "@/lib/data/types";
import {
  addDays,
  addMonths,
  formatLocalDate,
  formatTime,
  formatWeekRange,
  isLocalDate,
  localDate,
  startOfMonth,
  startOfWeek,
} from "@/lib/time";
import { AppNav } from "@/components/app-nav";
import { buttonClass } from "@/components/ui/button";
import { ChevronIcon, RepeatIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Calendar · Copaire" };

export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <Suspense fallback={<Skeleton rows={5} />}>
          <CalendarContent searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="calendar" />
    </>
  );
}

async function CalendarContent({ searchParams }: Pick<PageProps<"/calendar">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const params = await searchParams;
  const tz = household.family.timeZone;
  const today = localDate(new Date(), tz);
  const date = isLocalDate(params.date) ? params.date : today;
  const view = params.view === "month" ? "month" : "week";

  const notice =
    params.added === "1" ? "Item added." : params.saved === "1" ? "Changes saved." : params.removed === "1" ? "Deleted." : null;

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-3xl">Calendar</h1>
        <Link href={`/items/new?date=${date >= today ? date : today}&from=${encodeURIComponent(`/calendar?date=${date}${view === "month" ? "&view=month" : ""}`)}`} className={buttonClass("primary", "px-4 text-sm")}>
          Add item
        </Link>
      </header>

      <Link href="/plans" className="lift flex items-center gap-3 rounded-3xl bg-goal-soft p-4">
        <span className="flex -space-x-2" aria-hidden="true">
          <PlanGlyph kind="holiday" size={36} />
          <PlanGlyph kind="school" size={36} />
          <PlanGlyph kind="summer" size={36} />
        </span>
        <span className="min-w-0 flex-1 leading-snug">
          <span className="font-bold">Plans</span>
          <br />
          <span className="text-sm text-muted">Holidays, back to school, summer and care schedules, ready to send.</span>
        </span>
        <ChevronIcon className="h-5 w-5 shrink-0 text-muted" />
      </Link>

      <div className="grid grid-cols-2 rounded-2xl bg-surface p-1" role="tablist" aria-label="View">
        {(["week", "month"] as const).map((v) => (
          <Link
            key={v}
            role="tab"
            aria-selected={view === v}
            href={`/calendar?date=${date}${v === "month" ? "&view=month" : ""}`}
            className={`flex min-h-11 items-center justify-center rounded-xl font-bold ${
              view === v ? "bg-accent text-accent-foreground" : "text-muted"
            }`}
          >
            {v === "week" ? "Week" : "Month"}
          </Link>
        ))}
      </div>

      {notice ? <Notice>{notice}</Notice> : null}

      {view === "week" ? (
        <WeekView household={household} date={date} today={today} />
      ) : (
        <MonthView household={household} date={date} today={today} />
      )}
    </>
  );
}

function Stepper({ label, prev, next, current }: { label: string; prev: string; next: string; current: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Link href={prev} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-accent" aria-label="Earlier">
        <ChevronIcon dir="left" />
      </Link>
      <Link href={current} className="text-center font-display text-lg font-semibold">
        {label}
      </Link>
      <Link href={next} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-accent" aria-label="Later">
        <ChevronIcon />
      </Link>
    </div>
  );
}

type HouseholdArg = Exclude<Awaited<ReturnType<typeof getHousehold>>, "signed-out" | "no-family">;

async function WeekView({ household, date, today }: { household: HouseholdArg; date: string; today: string }) {
  const monday = startOfWeek(date);
  const items = await loadOccurrences(household, monday, addDays(monday, 7));
  const tz = household.family.timeZone;
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const from = `/calendar?date=${monday}`;

  return (
    <>
      <Stepper
        label={formatWeekRange(monday)}
        prev={`/calendar?date=${addDays(monday, -7)}`}
        next={`/calendar?date=${addDays(monday, 7)}`}
        current={`/calendar?date=${today}`}
      />
      {items.length === 0 ? (
        <div className="flex flex-col items-start gap-2 rounded-3xl border-2 border-dashed border-border p-5">
          <p className="font-bold">Nothing planned this week.</p>
          <p className="text-muted">Add the school runs and activities once, set them to repeat, and every week fills itself.</p>
        </div>
      ) : null}
      <ol className="flex flex-col gap-4">
        {days.map((d) => {
          const list = items.filter((o) => localDate(o.startsAt, tz) === d);
          const isToday = d === today;
          return (
            <li key={d} id={`day-${d}`} className="flex flex-col gap-2 scroll-mt-4">
              <div className="flex items-baseline justify-between">
                <h2 className={`text-base ${isToday ? "text-accent" : ""}`}>
                  {formatLocalDate(d, { weekday: "long", month: "short", day: "numeric" })}
                  {isToday ? " · Today" : ""}
                </h2>
                {d >= today ? (
                  <Link
                    href={`/items/new?date=${d}&from=${encodeURIComponent(from)}`}
                    className="min-h-11 content-center px-2 text-sm font-bold text-accent"
                    aria-label={`Add item on ${formatLocalDate(d, { weekday: "long", month: "long", day: "numeric" })}`}
                  >
                    + Add
                  </Link>
                ) : null}
              </div>
              {list.length === 0 ? (
                <p className="px-1 text-sm text-muted">Nothing planned.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-border rounded-3xl bg-surface">
                  {list.map((o) => (
                    <li key={o.id}>
                      <OccurrenceRow o={o} tz={tz} from={from} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

function OccurrenceRow({ o, tz, from }: { o: Occurrence; tz: string; from: string }) {
  const who = (m: { isMe: boolean; displayName: string } | null, none: string) => (m ? (m.isMe ? "You" : m.displayName) : none);
  const state = o.completion
    ? { text: `Done by ${who(o.completion.doneBy, "someone").replace(/^You$/, "you")} at ${formatTime(o.completion.doneAt, tz)}`, cls: "text-accent" }
    : o.status === "skipped"
      ? { text: "Skipped", cls: "text-muted" }
      : { text: "Planned", cls: "text-muted" };
  return (
    <Link href={`/items/${encodeURIComponent(o.id)}?from=${encodeURIComponent(from)}`} className="flex items-center gap-3 px-4 py-3">
      <span
        className={`flex h-10 w-[4.25rem] shrink-0 items-center justify-center whitespace-nowrap rounded-xl font-display text-sm font-semibold ${
          o.completion ? "bg-accent-soft" : o.status === "skipped" ? "bg-border/60 text-muted" : "bg-sun-soft"
        }`}
      >
        {formatTime(o.startsAt, tz)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`truncate font-bold ${o.status === "skipped" && !o.completion ? "text-muted line-through" : ""}`}>
          {o.title ?? categoryLabel(o.category)}
          {o.repeats ? (
            <span title={o.repeats}>
              <RepeatIcon className="ml-1.5 inline h-3.5 w-3.5 text-muted" />
              <span className="sr-only">, repeats</span>
            </span>
          ) : null}
        </span>
        <span className="truncate text-sm text-muted">
          {[o.children.map((c) => c.name).join(", "), who(o.responsible, "Unassigned")].filter(Boolean).join(" · ")}
        </span>
        <span className={`text-sm font-bold ${state.cls}`}>{state.text}</span>
      </span>
      <ChevronIcon className="h-5 w-5 shrink-0 text-muted" />
    </Link>
  );
}

async function MonthView({ household, date, today }: { household: HouseholdArg; date: string; today: string }) {
  const first = startOfMonth(date);
  const nextMonth = addMonths(date, 1);
  const gridStart = startOfWeek(first);
  const gridEnd = addDays(startOfWeek(addDays(nextMonth, -1)), 7);
  const items = await loadOccurrences(household, gridStart, gridEnd);
  const tz = household.family.timeZone;
  const days: string[] = [];
  for (let d = gridStart; d < gridEnd; d = addDays(d, 1)) days.push(d);

  const byDay = new Map<string, { planned: number; done: number }>();
  for (const o of items) {
    const d = localDate(o.startsAt, tz);
    const e = byDay.get(d) ?? { planned: 0, done: 0 };
    if (o.completion) e.done += 1;
    else if (o.status === "planned") e.planned += 1;
    byDay.set(d, e);
  }

  return (
    <>
      <Stepper
        label={formatLocalDate(first, { month: "long", year: "numeric" })}
        prev={`/calendar?view=month&date=${addMonths(date, -1)}`}
        next={`/calendar?view=month&date=${nextMonth}`}
        current={`/calendar?view=month&date=${today}`}
      />
      <div className="rounded-3xl bg-surface p-2">
        <div className="grid grid-cols-7 text-center text-xs font-bold text-muted" aria-hidden="true">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i} className="py-1">
              {d}
            </span>
          ))}
        </div>
        <ol className="grid grid-cols-7 gap-1">
          {days.map((d) => {
            const e = byDay.get(d);
            const inMonth = d >= first && d < nextMonth;
            const isToday = d === today;
            const count = (e?.planned ?? 0) + (e?.done ?? 0);
            const label = `${formatLocalDate(d, { weekday: "long", month: "long", day: "numeric" })}: ${
              count === 0 ? "nothing planned" : `${count} ${count === 1 ? "item" : "items"}${e?.done ? `, ${e.done} done` : ""}`
            }`;
            return (
              <li key={d}>
                <Link
                  href={`/calendar?date=${d}#day-${d}`}
                  aria-label={label}
                  className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl text-sm font-bold ${
                    isToday ? "bg-accent text-accent-foreground" : inMonth ? "" : "text-muted/60"
                  }`}
                >
                  {Number(d.slice(8))}
                  <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                    {Array.from({ length: Math.min(e?.done ?? 0, 3) }, (_, i) => (
                      <span key={`d${i}`} className={`h-1.5 w-1.5 rounded-full ${isToday ? "bg-accent-foreground" : "bg-leaf"}`} />
                    ))}
                    {Array.from({ length: Math.min(e?.planned ?? 0, Math.max(0, 3 - (e?.done ?? 0))) }, (_, i) => (
                      <span key={`p${i}`} className={`h-1.5 w-1.5 rounded-full ${isToday ? "bg-accent-foreground/60" : "bg-sun"}`} />
                    ))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="flex items-center gap-4 text-sm text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sun" aria-hidden="true" /> Planned
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-leaf" aria-hidden="true" /> Done
        </span>
        <span>Tap a day to see it.</span>
      </p>
    </>
  );
}
