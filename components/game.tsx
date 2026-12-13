import Link from "next/link";
import { ChevronIcon } from "@/components/ui/icons";
import { levelProgress, nextBadges, type Badge, type GardenLevel, type WeeklyGoal } from "@/lib/game";
import { formatLocalDate } from "@/lib/time";
import { jarLine, nextTarget, progressTo } from "@/lib/rewards";
import { Jar } from "./rewards";

/* The game layer's building blocks. The garden is shared by the family; goals and
   badges are personal and only shown to the parent they belong to. */

const BADGE_COLOURS: Record<string, string> = {
  first: "#ff8fa3",
  early: "#ffb547",
  late: "#7c8cff",
  full: "#ff9f6b",
  extra: "#57c08e",
  kinds: "#c7a6ff",
  plan: "#4fc2bc",
  run: "#ff7a59",
};

function badgeColour(key: string): string {
  return BADGE_COLOURS[key] ?? "#ffd166";
}

/** A small rosette. Earned ones are in colour; the rest are outlines. */
export function BadgeIcon({ badge, size = 48, shine = false }: { badge: Badge; size?: number; shine?: boolean }) {
  const got = badge.earnedOn !== null;
  const colour = badgeColour(badge.key);
  return (
    <svg
      className={shine ? "badge-shine" : undefined}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      {got ? (
        <>
          <path d="M16 30l-4 16 8-4 4 6 2-16zM32 30l4 16-8-4-4 6-2-16z" fill={colour} opacity=".7" />
          <circle cx="24" cy="20" r="17" fill={colour} />
          <circle cx="24" cy="20" r="12" fill="#fff" opacity=".35" />
          <BadgeGlyph k={badge.key} colour="#1e2233" />
        </>
      ) : (
        <>
          <circle cx="24" cy="20" r="16" fill="none" stroke="var(--border)" strokeWidth="3" strokeDasharray="4 4" />
          <BadgeGlyph k={badge.key} colour="var(--muted)" />
        </>
      )}
    </svg>
  );
}

function BadgeGlyph({ k, colour }: { k: string; colour: string }) {
  switch (k) {
    case "first":
      return (
        <g fill={colour}>
          <circle cx="24" cy="17" r="4" />
          <path d="M23 20h2v9h-2z" />
          <ellipse cx="20" cy="25" rx="4" ry="2" />
        </g>
      );
    case "early":
      return (
        <g stroke={colour} strokeWidth="2.5" strokeLinecap="round" fill="none">
          <circle cx="24" cy="21" r="5" fill={colour} />
          <path d="M24 10v3M24 29v3M13 21h3M32 21h3M16 13l2 2M30 27l2 2M32 13l-2 2M16 29l2-2" />
        </g>
      );
    case "late":
      return <path d="M28 11a10 10 0 1 0 0 18 8 8 0 1 1 0-18z" fill={colour} />;
    default:
      return (
        <path
          d="M24 10l3.1 6.6 7.2.8-5.4 4.9 1.5 7.1L24 25.8l-6.4 3.6 1.5-7.1-5.4-4.9 7.2-.8z"
          fill={colour}
        />
      );
  }
}

/** The family garden's level and how close the next one is. Shared, never split by parent. */
export function GardenLevelBar({
  garden,
  counts = "Anything either of you marks done counts.",
}: {
  garden: GardenLevel;
  /** What grows it, in a word for whoever is looking. */
  counts?: string;
}) {
  const pct = Math.round(levelProgress(garden) * 100);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-bold">
          Level {garden.level} · {garden.name}
        </span>
        <span className="shrink-0 text-muted">
          {garden.flowers} {garden.flowers === 1 ? "flower" : "flowers"}
        </span>
      </div>
      <div
        className="h-3 overflow-hidden rounded-full bg-accent-soft"
        role="progressbar"
        aria-label="Family garden level"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="shimmer h-full rounded-full bg-leaf transition-[width] duration-700" style={{ width: `${Math.max(pct, 3)}%` }} />
      </div>
      <p className="text-xs text-muted">
        {garden.next === null
          ? "The garden is in full bloom."
          : `${garden.next - garden.flowers} more to grow it into a ${garden.nextName?.toLowerCase()}. ${counts}`}
      </p>
    </div>
  );
}

/** Your weekly goal as a ring of days. Personal, only you see it. */
export function GoalRing({ goal, size = 76 }: { goal: WeeklyGoal; size?: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, goal.days / goal.target);
  return (
    <svg width={size} height={size} viewBox="0 0 76 76" role="img" aria-label={`${goal.days} of ${goal.target} days`}>
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--goal-soft)" strokeWidth="9" />
      <circle
        cx="38"
        cy="38"
        r={r}
        fill="none"
        stroke="var(--goal)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={`${c * frac} ${c}`}
        transform="rotate(-90 38 38)"
        className="transition-[stroke-dasharray] duration-700"
      />
      <text x="38" y="44" textAnchor="middle" className="font-display" fontSize="19" fontWeight="600" fill="currentColor">
        {goal.reached ? "✓" : `${goal.days}/${goal.target}`}
      </text>
    </svg>
  );
}

export function goalLine(goal: WeeklyGoal): string {
  if (goal.reached) return `Goal reached: something done on ${goal.days} ${goal.days === 1 ? "day" : "days"} this week.`;
  const left = goal.target - goal.days;
  return `Do something on ${goal.target} days this week. ${left} ${left === 1 ? "day" : "days"} to go.`;
}

/** Earned badges first, then the ones still to earn with how close you are. */
export function BadgeShelf({ badges, thisWeek }: { badges: Badge[]; thisWeek: string }) {
  const earned = badges.filter((b) => b.earnedOn !== null);
  // Closest first, so the next one to earn is at the top.
  const locked = nextBadges(badges, badges.length);
  return (
    <div className="flex flex-col gap-4">
      {earned.length === 0 ? (
        <p className="text-muted">Your first badge comes with your first thing done.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-3">
          {earned.map((b) => {
            const fresh = b.earnedOn! >= thisWeek;
            return (
              <li key={b.key} className="flex flex-col items-center gap-1 text-center">
                <BadgeIcon badge={b} shine={fresh} />
                <span className="text-sm leading-tight font-bold">{b.title}</span>
                <span className="text-xs text-muted">
                  {fresh ? "New this week" : formatLocalDate(b.earnedOn!, { month: "short", day: "numeric" })}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {locked.length > 0 ? (
        <details className="group">
          <summary className="min-h-11 cursor-pointer content-center font-bold text-accent">
            {locked.length} more to earn
          </summary>
          <ul className="mt-2 flex flex-col gap-3">
            {locked.map((b) => (
              <li key={b.key} className="flex items-center gap-3">
                <BadgeIcon badge={b} size={40} />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex justify-between gap-2 text-sm">
                    <span className="font-bold">{b.title}</span>
                    <span className="shrink-0 text-muted">
                      {b.have} of {b.need}
                    </span>
                  </span>
                  <span className="text-xs text-muted">{b.how}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-goal-soft" aria-hidden="true">
                    <span className="block h-full rounded-full bg-goal" style={{ width: `${(b.have / b.need) * 100}%` }} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

const PETALS = ["#ff8fa3", "#ffd166", "#9ad0ff", "#c7a6ff", "#57c08e", "#ff9f6b"];

/** A one-off shower of petals behind a celebration. Decorative only. */
export function Petals({ count = 14 }: { count?: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 h-24 overflow-hidden" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="petal absolute top-0 block h-2.5 w-2 rounded-full"
          style={{
            left: `${(i * 37) % 100}%`,
            background: PETALS[i % PETALS.length],
            animationDelay: `${(i % 7) * 90}ms`,
          }}
        />
      ))}
    </div>
  );
}

/** What Copaire is for, in three steps. Shown until the family has a few things done. */
export function HowItWorks({ compact = false }: { compact?: boolean }) {
  const steps = [
    { n: 1, title: "Plan the week", text: "Pick-ups, meals, bedtimes, or a ready-made plan for the holidays. Add once, set to repeat." },
    { n: 2, title: "Tap when it's done", text: "One tap records who did it and when. No typing." },
    { n: 3, title: "Find it in seconds", text: "Ask who did what, send a plan to the other parent, and see the week add up." },
  ];
  return (
    <section aria-labelledby="how-heading" className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
      <h2 id="how-heading" className="text-lg">
        {compact ? "How Copaire works" : "Shared care, made visible"}
      </h2>
      <ol className="flex flex-col gap-3">
        {steps.map((s) => (
          <li key={s.n} className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display font-semibold text-accent">
              {s.n}
            </span>
            <span className="flex flex-col">
              <span className="font-bold">{s.title}</span>
              <span className="text-sm text-muted">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      {compact ? null : (
        <p className="text-sm text-muted">
          The record is plain facts. The fun is around it: no scores, and no comparing parents.
        </p>
      )}
    </section>
  );
}

/** Links to the recap, where the full shelf lives. */
export function BadgeStrip({ badges }: { badges: Badge[] }) {
  const earned = badges.filter((b) => b.earnedOn !== null);
  const [next] = nextBadges(badges, 1);
  return (
    <Link href="/recap" className="flex items-center gap-3 rounded-3xl bg-surface p-4">
      <span className="flex -space-x-3">
        {(earned.length > 0 ? earned.slice(-3) : badges.slice(0, 1)).map((b) => (
          <BadgeIcon key={b.key} badge={b} size={40} />
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold">
          {earned.length} {earned.length === 1 ? "badge" : "badges"}
        </span>
        <span className="truncate text-sm text-muted">
          {next ? `Next: ${next.title}, ${next.have} of ${next.need}` : "Every badge earned"}
        </span>
      </span>
    </Link>
  );
}

/** Links to the rewards screen with the parent's own jar. Personal, never compared. */
export function JarStrip({ balance }: { balance: number }) {
  const next = nextTarget(balance);
  const ready = next === null || (next.tier !== "small" && balance >= 10);
  return (
    <Link href="/rewards" className={`lift flex items-center gap-3 rounded-3xl bg-surface p-4 ${ready ? "ready-pulse" : ""}`}>
      <Jar fill={next ? progressTo(balance, next.cost) : 1} flowers={balance} size={40} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold">
          Your rewards · {balance} {balance === 1 ? "flower" : "flowers"}
        </span>
        <span className="text-sm text-muted">{ready ? "A treat is ready to claim." : jarLine(balance)}</span>
      </span>
      <ChevronIcon className="h-5 w-5 shrink-0 text-muted" />
    </Link>
  );
}
