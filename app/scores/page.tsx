import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getTeamWeek } from "@/lib/data/team";
import type { Household } from "@/lib/data/types";
import { competitionState } from "@/lib/game-state";
import { AppNav } from "@/components/app-nav";
import { GoalRing } from "@/components/goal-ring";
import { buttonClass } from "@/components/ui/button";
import { TrophyIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { CompetitionToggle } from "./competition-toggle";

export const metadata: Metadata = { title: "Scores · Copaire" };

export default function ScoresPage({ searchParams }: PageProps<"/scores">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <h1 className="text-3xl">Scores</h1>
        <Suspense fallback={<Skeleton rows={4} />}>
          <ScoresContent searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="scores" />
    </>
  );
}

async function ScoresContent({ searchParams }: Pick<PageProps<"/scores">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const view = (await searchParams).view === "h2h" ? "h2h" : "team";

  return (
    <>
      <div className="grid grid-cols-2 rounded-2xl bg-surface p-1" role="tablist" aria-label="Scores view">
        {(
          [
            ["team", "Same team"],
            ["h2h", "Head-to-head"],
          ] as const
        ).map(([key, label]) => (
          <Link
            key={key}
            role="tab"
            aria-selected={view === key}
            href={key === "team" ? "/scores" : "/scores?view=h2h"}
            className={`flex min-h-11 items-center justify-center rounded-xl font-bold ${
              view === key ? "bg-accent text-accent-foreground" : "text-muted"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>
      {view === "team" ? <SameTeam household={household} /> : <HeadToHead household={household} />}
    </>
  );
}

async function SameTeam({ household }: { household: Household }) {
  const t = await getTeamWeek(household);
  const kids = household.children.map((c) => c.name);
  const forWhom = kids.length === 0 ? "your children" : kids.length === 1 ? kids[0] : `${kids.slice(0, -1).join(", ")} and ${kids.at(-1)}`;
  const max = Math.max(1, ...t.byCategory.map((c) => c.count));
  return (
    <>
      <section className="flex items-center gap-5 rounded-3xl bg-surface p-5" aria-labelledby="goal-heading">
        <GoalRing progress={t.progress} size={104}>
          <span className="font-display text-3xl font-semibold leading-none">{t.done}</span>
          <span className="text-xs font-bold text-muted">of {t.goal}</span>
        </GoalRing>
        <div>
          <h2 id="goal-heading" className="text-lg">
            Family goal
          </h2>
          <p className="text-sm text-muted">
            {t.done} of {t.goal} things done together. Everything anyone did for {forWhom} this week counts toward it.
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-3xl bg-surface p-4" aria-labelledby="cat-heading">
        <h2 id="cat-heading" className="text-base">
          This week by category
        </h2>
        {t.byCategory.length === 0 ? (
          <p className="text-sm text-muted">Nothing marked done yet this week. Everything your family does shows up here.</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {t.byCategory.map((c) => (
              <li key={c.category} className="flex items-center gap-3 text-sm">
                <span className="w-32 shrink-0 truncate">{c.label}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-border">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${(c.count / max) * 100}%` }} />
                </span>
                <span className="w-6 text-right font-extrabold">{c.count}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-sun-soft p-4">
          <p className="font-display text-2xl font-semibold">
            {t.streakWeeks} {t.streakWeeks === 1 ? "week" : "weeks"}
          </p>
          <p className="text-sm font-bold text-muted">Family streak</p>
        </div>
        <div className="rounded-3xl bg-accent-soft p-4">
          <p className="font-display text-2xl font-semibold">
            {t.goalsHit} of {t.goalWeeks}
          </p>
          <p className="text-sm font-bold text-muted">Weekly goals hit</p>
        </div>
      </div>

      <Link href="/recap" className={buttonClass("secondary")}>
        Open my weekly recap
      </Link>
      <p className="text-sm text-muted">
        You can change the weekly goal in <Link href="/family" className="font-bold text-accent underline-offset-4 hover:underline">Family</Link>.
      </p>
    </>
  );
}

function HeadToHead({ household }: { household: Household }) {
  const s = competitionState(household.members);
  if (s.headToHead) {
    // The scoreboard arrives with the rest of head-to-head (SPEC: H2H-3 to H2H-6).
    return (
      <div className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
        <p className="font-bold">Friendly competition is on for you both.</p>
        <CompetitionToggle on variant="link" />
      </div>
    );
  }
  const other = s.other;
  const stateLabel = (on: boolean) => (on ? "On" : "Off");
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-surface p-5" aria-labelledby="h2h-heading">
      <TrophyIcon className="h-12 w-12 text-sun" />
      <h2 id="h2h-heading" className="text-xl">
        Friendly competition is off
      </h2>
      <p className="text-sm text-muted">
        Head-to-head scores, weekly awards and lateness demerits appear only when both parents switch this on. Either of
        you can switch it off at any time. The effort log always stays a plain record.
      </p>
      <ul className="flex flex-col gap-2 text-sm">
        <li className="flex justify-between rounded-xl bg-background px-3 py-2.5">
          <span className="font-extrabold">You</span>
          <span className="font-bold text-muted">{stateLabel(s.me.competitionOptIn)}</span>
        </li>
        {other ? (
          <li className="flex justify-between rounded-xl bg-background px-3 py-2.5">
            <span className="font-extrabold">{other.displayName}</span>
            <span className="font-bold text-muted">
              {other.isPlaceholder ? "No account yet" : stateLabel(other.competitionOptIn)}
            </span>
          </li>
        ) : null}
      </ul>
      {other?.isPlaceholder ? (
        <p className="text-sm text-muted">
          {other.displayName} can switch it on once they join with their own account. Inviting the other parent is coming
          in a later update.
        </p>
      ) : !other ? (
        <p className="text-sm text-muted">Head-to-head needs a second parent. Copaire works just as well for one.</p>
      ) : null}
      <CompetitionToggle on={s.me.competitionOptIn} />
    </section>
  );
}
