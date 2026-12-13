import Link from "next/link";
import type { Metadata } from "next";
import { HowItWorks } from "@/components/game";
import { Pip } from "@/components/pip";
import { buttonClass } from "@/components/ui/button";
import { ChevronIcon } from "@/components/ui/icons";
import { HEADLINES, TOUR_STEPS } from "@/lib/tour";
import { TIERS, TOP_PRIZE } from "@/lib/rewards";

export const metadata: Metadata = { title: "What Copaire is about · Copaire" };

const FUN = [
  {
    title: "A family garden",
    text: "Every thing done, by anyone, grows a flower. You grow it together and level it up as a team.",
    tone: "bg-accent-soft",
  },
  {
    title: "Your own goal and badges",
    text: "A weekly goal that grows with you, and badges for the care you give. Only you see them.",
    tone: "bg-goal-soft",
  },
  {
    title: "Rewards you choose",
    text: `Each entry you log adds a flower to your own jar. When you claim a treat, the other parent can say thanks or turn it into a gift. Treats start at ${TIERS[0].cost} flowers, and the top prize, ${TOP_PRIZE.label.toLowerCase()}, is ${TOP_PRIZE.cost}.`,
    tone: "bg-sun-soft",
  },
  {
    title: "A family circle",
    text: "Grandparents, a sitter or an older child can cheer you on with posts, drawings and a weekly challenge.",
    tone: "bg-surface",
  },
];

const PROMISES = [
  "The log is plain facts. No points, scores or ratings on entries.",
  "Parents are never ranked or compared. You're on the same team.",
  "It's fully useful to one parent alone. The other parent can answer a plan without an account.",
  "Plan links open one plan only, and stop working after 30 days.",
  "Children are stored by first name or nickname only.",
  "Your goal, badges and reward jar are private. A claimed treat is shared one at a time, so the other parent can say thanks.",
  "You can export the whole log at any time.",
];

/** What the app is for, in plain words. Open to everyone, signed in or not. */
export default function AboutPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-7 px-5 pt-8 pb-16">
      <header className="flex flex-col gap-3">
        <Link href="/today" className="-ml-1 flex min-h-11 w-fit items-center gap-1 text-sm font-bold text-accent">
          <ChevronIcon dir="left" className="h-4 w-4" /> Back to the app
        </Link>
        <Pip mood="hello" size={72} />
        <h1 className="text-3xl leading-tight">What Copaire is about</h1>
        <p className="text-lg text-muted">
          Sharing the care of children is a lot of small, often invisible work. Copaire keeps it straight, kindly:
          what the children need today, who did what, and the plan for the weeks ahead, without keeping score.
        </p>
      </header>

      <section aria-labelledby="best-heading" className="flex flex-col gap-3">
        <h2 id="best-heading" className="text-xl">
          What it does best
        </h2>
        <ol className="flex flex-col gap-2">
          {HEADLINES.map((h, i) => (
            <li key={h.title} className="rise-in flex gap-3 rounded-3xl bg-accent-soft p-4" style={{ "--i": i } as React.CSSProperties}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent font-display font-semibold text-accent-foreground">
                {i + 1}
              </span>
              <span className="flex flex-col">
                <span className="font-bold">{h.title}</span>
                <span className="text-sm">{h.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <HowItWorks />

      <section aria-labelledby="tabs-heading" className="flex flex-col gap-3">
        <h2 id="tabs-heading" className="text-xl">
          Find your way round
        </h2>
        <p className="text-muted">The bar along the bottom has six tabs.</p>
        <ul className="flex flex-col gap-2">
          {TOUR_STEPS.filter((s) => s.tab !== null).map((s, i) => (
            <li key={s.title} className="rise-in flex flex-col gap-1 rounded-3xl bg-surface p-4" style={{ "--i": i } as React.CSSProperties}>
              <h3 className="text-lg">{s.title}</h3>
              <p className="text-sm">{s.body}</p>
              {s.points ? (
                <ul className="flex flex-col gap-0.5 text-sm text-muted">
                  {s.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="fun-heading" className="flex flex-col gap-3">
        <h2 id="fun-heading" className="text-xl">
          The fun around it
        </h2>
        <ul className="grid gap-2">
          {FUN.map((f) => (
            <li key={f.title} className={`rounded-3xl p-4 ${f.tone}`}>
              <h3 className="text-base font-bold">{f.title}</h3>
              <p className="text-sm">{f.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="promise-heading" className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
        <h2 id="promise-heading" className="text-xl">
          What we promise
        </h2>
        <ul className="flex flex-col gap-2">
          {PROMISES.map((p) => (
            <li key={p} className="flex gap-2">
              <span className="text-leaf" aria-hidden="true">
                ●
              </span>
              {p}
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-2">
        <Link href="/today?tour=1" className={buttonClass("primary")}>
          Replay the tour
        </Link>
        <Link href="/" className={buttonClass("secondary")}>
          Go to the welcome page
        </Link>
      </div>
    </main>
  );
}
