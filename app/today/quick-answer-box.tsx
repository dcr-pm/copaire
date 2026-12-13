import Link from "next/link";
import type { Answer } from "@/lib/data/quick-answer";
import { inputClass } from "@/components/ui/field";
import { SearchIcon } from "@/components/ui/icons";

/**
 * "Did anyone pack the inhaler?" A plain search box at the top of Today, with the answer
 * right under it: who did it, and when. Works without JavaScript.
 */
export function QuickAnswerBox({ query, answers }: { query: string; answers: Answer[] | null }) {
  return (
    <section aria-labelledby="ask-heading" className="flex flex-col gap-2">
      <h2 id="ask-heading" className="sr-only">
        Ask who did what
      </h2>
      <form action="/today" method="get" role="search" className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          maxLength={100}
          enterKeyHint="search"
          aria-label="Ask who did what"
          placeholder="Did anyone pack the inhaler?"
          className={`${inputClass} rounded-full pr-24 pl-11 shadow-sm`}
        />
        <button
          type="submit"
          className="absolute top-1/2 right-1.5 min-h-10 -translate-y-1/2 rounded-full bg-accent px-4 text-sm font-extrabold text-accent-foreground active:scale-[0.97]"
        >
          Find
        </button>
      </form>

      {answers === null ? null : answers.length === 0 ? (
        <div role="status" className="rise-in flex flex-col gap-1 rounded-3xl border-2 border-dashed border-border p-4">
          <p className="font-bold">Nothing logged matches &ldquo;{query}&rdquo;</p>
          <p className="text-sm text-muted">
            It looks back 90 days at names, notes and children. Try one word, like &ldquo;inhaler&rdquo; or
            &ldquo;dentist&rdquo;.
          </p>
          <Link href="/today" className="min-h-11 w-fit content-center text-sm font-bold text-accent">
            Clear search
          </Link>
        </div>
      ) : (
        <div role="status" className="flex flex-col gap-2">
          <ul className="flex flex-col gap-2">
            {answers.map((a, i) => (
              <li key={a.id} className="rise-in" style={{ "--i": i } as React.CSSProperties}>
                <Link href={`/log/${a.id}`} className="lift flex items-start gap-3 rounded-3xl bg-surface p-4">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-lg font-semibold ${
                      a.mine ? "bg-accent-soft text-accent" : "bg-goal-soft text-goal"
                    }`}
                    aria-hidden="true"
                  >
                    {a.who.slice(0, 1)}
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="font-bold">
                      {a.who} · {a.when}
                    </span>
                    <br />
                    <span>
                      {a.what}
                      {a.children ? <span className="text-muted"> for {a.children}</span> : null}
                    </span>
                    {a.note ? <span className="block truncate text-sm text-muted">{a.note}</span> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/today" className="min-h-11 w-fit content-center text-sm font-bold text-accent">
            Clear search
          </Link>
        </div>
      )}
    </section>
  );
}
