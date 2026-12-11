import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMyBadges } from "@/lib/data/badges";
import { getMyProgress } from "@/lib/data/game";
import { getHousehold } from "@/lib/data/household";
import { formatLocalDate, localDate } from "@/lib/time";
import { XP_ON_TIME, XP_PLANNED, XP_QUICK_ADD, XP_STREAK_WEEK } from "@/lib/xp";
import { AppNav } from "@/components/app-nav";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Awards · Copaire" };

export default function AwardsPage() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <h1 className="text-3xl">Awards</h1>
        <Suspense fallback={<Skeleton rows={4} />}>
          <AwardsContent />
        </Suspense>
      </main>
      <AppNav current="awards" />
    </>
  );
}

const n = (x: number) => x.toLocaleString("en-CA");

async function AwardsContent() {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const [p, badges] = await Promise.all([getMyProgress(household), getMyBadges(household)]);
  const tz = household.family.timeZone;
  const earnedCount = badges.filter((b) => b.earnedAt).length;

  return (
    <>
      <section className="flex flex-col gap-3 rounded-3xl bg-surface p-5" aria-label="Your level">
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent font-display text-3xl font-bold text-sun">
            {p.level}
          </span>
          <div>
            <p className="font-display text-xl font-semibold">{p.name}</p>
            <p className="text-sm text-muted">
              Next: Level {p.level + 1} · {p.nextName}
            </p>
          </div>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="XP toward the next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.progress * 100)}>
          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, p.progress * 100)}%` }} />
        </div>
        <div className="flex justify-between text-xs font-bold text-muted">
          <span>{n(p.xp)} XP</span>
          <span>
            {n(p.toNext)} XP to level {p.level + 1}
          </span>
        </div>
      </section>

      <h2 className="text-xl">
        Badges · {earnedCount} of {badges.length}
      </h2>
      <ul className="grid grid-cols-3 gap-2.5">
        {badges.map((b) => {
          const earned = b.earnedAt !== null;
          return (
            <li key={b.key} className="flex flex-col items-center gap-1.5 rounded-3xl bg-surface px-1.5 py-3 text-center">
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-full ${earned ? "bg-sun text-[#1e2233]" : "bg-border text-muted"}`}
                aria-hidden="true"
              >
                {earned ? (
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                    <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <rect x="5" y="11" width="14" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                )}
              </span>
              <span className="text-sm font-extrabold leading-tight">{b.name}</span>
              <span className="text-xs leading-tight text-muted">
                {earned
                  ? `Earned ${formatLocalDate(localDate(b.earnedAt!, tz), { month: "short", day: "numeric" })}`
                  : b.target === 1
                    ? b.goal
                    : `${b.current} of ${b.target}`}
              </span>
              <span className="sr-only">{earned ? "Earned." : `Not yet: ${b.goal}.`}</span>
            </li>
          );
        })}
      </ul>

      <section className="flex flex-col gap-1.5 rounded-3xl bg-accent-soft p-4 text-sm" aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-base">
          How XP works
        </h2>
        <p>Mark a planned item done · +{XP_PLANNED}</p>
        <p>Done within the on-time window · +{XP_ON_TIME}</p>
        <p>Log something unplanned · +{XP_QUICK_ADD}</p>
        <p>Keep the weekly streak going · +{XP_STREAK_WEEK}</p>
        <p className="text-muted">XP and badges are yours alone and never appear in the effort log.</p>
      </section>
    </>
  );
}
