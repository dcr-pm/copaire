import type { Game } from "@/lib/data/game";
import type { MyRecap } from "@/lib/data/recap-view";
import { BadgeShelf, GardenLevelBar, GoalRing, goalLine } from "@/components/game";
import { Pip } from "@/components/pip";

/** The personal recap. Used on screen and in the print view, so they always match. */
export function RecapCard({ recap, name, game }: { recap: MyRecap; name: string; game?: Game }) {
  const max = Math.max(1, ...recap.byCategory.map((c) => c.count));
  const headline =
    recap.total === 0
      ? recap.isThisWeek
        ? "A fresh week"
        : "A quiet week"
      : `${name}, you handled ${recap.total} ${recap.total === 1 ? "thing" : "things"}`;

  return (
    <div className="flex flex-col gap-4">
      <section className="flex items-center gap-4 rounded-3xl bg-surface p-5">
        <Pip mood={recap.total > 0 ? "happy" : "hello"} size={64} />
        <div className="flex min-w-0 flex-col">
          <h2 className="text-2xl leading-tight">{headline}</h2>
          <p className="text-muted">
            {recap.total === 0
              ? recap.isThisWeek
                ? "Anything you mark done this week will show up here."
                : "Some weeks are like that."
              : recap.isThisWeek
                ? "So far this week. Thank you for showing up."
                : "That week, for your family."}
          </p>
        </div>
      </section>

      {recap.byCategory.length > 0 ? (
        <section aria-labelledby="by-category" className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
          <h2 id="by-category" className="text-lg">
            What you did
          </h2>
          <ul className="flex flex-col gap-2.5">
            {recap.byCategory.map((c) => (
              <li key={c.category} className="flex flex-col gap-1">
                <span className="flex justify-between text-sm font-bold">
                  <span>{c.label}</span>
                  <span>{c.count}</span>
                </span>
                <span className="h-2.5 overflow-hidden rounded-full bg-accent-soft" aria-hidden="true">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${(c.count / max) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {recap.highlights.length > 0 ? (
        <section aria-labelledby="highlights" className="flex flex-col gap-2 rounded-3xl bg-sun-soft p-5">
          <h2 id="highlights" className="text-lg">
            Highlights
          </h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {recap.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <section className="flex flex-col gap-1 rounded-3xl bg-surface p-4">
          <h2 className="text-sm font-bold text-muted">Streak</h2>
          <p className="font-display text-3xl font-semibold">{recap.streak}</p>
          <p className="text-sm text-muted">
            {recap.streak === 0
              ? "Starts with your next thing done."
              : `${recap.streak === 1 ? "week" : "weeks in a row"} with something done`}
          </p>
        </section>
        <section className="flex flex-col gap-1 rounded-3xl bg-surface p-4">
          <h2 className="text-sm font-bold text-muted">All time</h2>
          <p className="font-display text-3xl font-semibold">{recap.allTime}</p>
          <p className="text-sm text-muted">
            {recap.next ? `${recap.next - recap.allTime} more to ${recap.next}` : "Every milestone reached"}
          </p>
        </section>
      </div>

      {game ? (
        <>
          {recap.isThisWeek ? (
            <section aria-labelledby="goal" className="flex items-center gap-4 rounded-3xl bg-goal-soft p-5">
              <span className="text-goal">
                <GoalRing goal={game.goal} />
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <h2 id="goal" className="text-lg">
                  Your weekly goal
                </h2>
                <p className="text-sm">{goalLine(game.goal)}</p>
                <p className="text-xs text-muted">It sets itself: one more day than last week, from 3 up to 7.</p>
              </div>
            </section>
          ) : null}

          <section aria-labelledby="badges" className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
            <h2 id="badges" className="text-lg">
              Your badges
            </h2>
            <BadgeShelf badges={game.badges} thisWeek={recap.weekStart} />
          </section>

          <section aria-labelledby="garden" className="flex flex-col gap-3 rounded-3xl bg-accent-soft p-5">
            <h2 id="garden" className="text-lg">
              Your family garden
            </h2>
            {recap.isThisWeek ? (
              <p className="text-sm">
                Together, your family grew {game.weekFlowers} {game.weekFlowers === 1 ? "flower" : "flowers"} this week.
              </p>
            ) : null}
            <GardenLevelBar garden={game.garden} />
          </section>
        </>
      ) : null}
    </div>
  );
}
