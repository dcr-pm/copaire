import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getLog } from "@/lib/data/log";
import { byDay, toLogRows } from "@/lib/data/log-view";
import { getGame } from "@/lib/data/game";
import { getMyRecap, weekFrom } from "@/lib/data/recap-view";
import type { Household } from "@/lib/data/types";
import { addDays, formatWeekRange } from "@/lib/time";
import { AppNav } from "@/components/app-nav";
import { RecapCard } from "@/components/recap-card";
import { JarStrip } from "@/components/game";
import { getJarBalance } from "@/lib/data/rewards";
import { buttonClass } from "@/components/ui/button";
import { ChevronIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Weekly recap · Copaire" };

export default function RecapPage({ searchParams }: PageProps<"/recap">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl">Weekly recap</h1>
          <p className="text-muted">The care you gave this week, counted and celebrated. My week is only for you.</p>
        </div>
        <Suspense fallback={<Skeleton rows={4} />}>
          <RecapContent searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="recap" />
    </>
  );
}

async function RecapContent({ searchParams }: Pick<PageProps<"/recap">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const params = await searchParams;
  const { weekStart, thisWeek } = weekFrom(params.week, household.family.timeZone);
  const tab = params.tab === "family" ? "family" : "me";
  const link = (week: string, t: string) => `/recap?week=${week}${t === "family" ? "&tab=family" : ""}`;

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Link href={link(addDays(weekStart, -7), tab)} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-accent" aria-label="Week before">
          <ChevronIcon dir="left" />
        </Link>
        <p className="text-center font-display text-lg font-semibold">
          {weekStart === thisWeek ? "This week" : formatWeekRange(weekStart)}
        </p>
        {weekStart < thisWeek ? (
          <Link href={link(addDays(weekStart, 7), tab)} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-accent" aria-label="Week after">
            <ChevronIcon />
          </Link>
        ) : (
          <span className="h-11 w-11" aria-hidden="true" />
        )}
      </div>

      <div className="grid grid-cols-2 rounded-2xl bg-surface p-1" role="tablist" aria-label="Whose week">
        {(["me", "family"] as const).map((t) => (
          <Link
            key={t}
            role="tab"
            aria-selected={tab === t}
            href={link(weekStart, t)}
            className={`flex min-h-11 items-center justify-center rounded-xl font-bold ${
              tab === t ? "bg-accent text-accent-foreground" : "text-muted"
            }`}
          >
            {t === "me" ? "My week" : "Family week"}
          </Link>
        ))}
      </div>

      {tab === "me" ? (
        <MyWeek household={household} weekStart={weekStart} />
      ) : (
        <FamilyWeek household={household} weekStart={weekStart} />
      )}
    </>
  );
}

async function MyWeek({ household, weekStart }: { household: Household; weekStart: string }) {
  const [recap, game, jar] = await Promise.all([
    getMyRecap(household, weekStart),
    getGame(household),
    getJarBalance(household),
  ]);
  return (
    <>
      <RecapCard recap={recap} name={household.me.displayName} game={game} />
      <Link href={`/recap/print?week=${weekStart}`} className={buttonClass("secondary")}>
        Share recap
      </Link>
      <JarStrip balance={jar} />
    </>
  );
}

/** Everything done in the family this week, as a plain list. No totals, no comparing. */
async function FamilyWeek({ household, weekStart }: { household: Household; weekStart: string }) {
  const { entries } = await getLog(household, {
    range: "custom",
    from: weekStart,
    to: addDays(weekStart, 6),
    person: null,
    child: null,
    category: null,
  });
  const groups = byDay(toLogRows(entries, household.family.timeZone, { youLabel: true }));
  if (groups.length === 0) {
    return (
      <div className="flex flex-col gap-2 rounded-3xl border-2 border-dashed border-border p-5">
        <p className="font-bold">Nothing marked done this week yet.</p>
        <p className="text-muted">Everything your family marks done shows up here, with who did it.</p>
      </div>
    );
  }
  return (
    <>
      <section className="flex items-center gap-3 rounded-3xl bg-accent-soft p-4">
        <span className="font-display text-3xl font-semibold text-accent">{entries.length}</span>
        <p className="text-sm leading-snug">
          <span className="font-bold">{entries.length === 1 ? "flower" : "flowers"} in the family garden this week.</span>
          <br />
          Everything your family marked done, newest first. You are on the same team.
        </p>
      </section>
      <ol className="flex flex-col gap-4">
        {groups.map((g) => (
          <li key={g.day} className="flex flex-col gap-2">
            <h2 className="text-base">{g.label}</h2>
            <ul className="flex flex-col divide-y divide-border rounded-3xl bg-surface">
              {g.rows.map((r) => (
                <li key={r.id} className="flex flex-col px-4 py-3">
                  <span className="font-bold">
                    {r.what}
                    {r.children ? <span className="font-normal text-muted"> · {r.children}</span> : null}
                  </span>
                  <span className="text-sm text-muted">
                    {r.by} at {r.doneTime}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </>
  );
}
