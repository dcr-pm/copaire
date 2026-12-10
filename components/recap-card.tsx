import { MILESTONES } from "@/lib/recap";
import type { MyRecap } from "@/lib/data/recap-view";
import { Pip } from "@/components/pip";

/** The personal recap. Used on screen and in the print view, so they always match. */
export function RecapCard({ recap, name }: { recap: MyRecap; name: string }) {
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

      <section aria-labelledby="milestones" className="flex flex-col gap-2 rounded-3xl bg-surface p-5">
        <h2 id="milestones" className="text-lg">
          Milestones
        </h2>
        <ol className="flex justify-between gap-1">
          {MILESTONES.map((m) => {
            const got = recap.reached.includes(m);
            return (
              <li key={m} className="flex flex-col items-center gap-1">
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-full font-display font-semibold ${
                    got ? "bg-leaf text-white" : "border-2 border-dashed border-border text-muted"
                  }`}
                >
                  {m}
                </span>
                <span className="sr-only">{got ? "reached" : "not yet"}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
