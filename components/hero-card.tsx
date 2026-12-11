import { Pip, type PipMood } from "@/components/pip";
import { FlameIcon } from "@/components/ui/icons";

export type HeroProgress = {
  level: number;
  name: string;
  xp: number;
  next: number;
  toNext: number;
  progress: number;
  streakWeeks: number;
};

const n = (x: number) => x.toLocaleString("en-CA");

/** Your own level, XP and streak, with Pip. Private to you (XP-4, XP-5). */
export function HeroCard({
  progress: p,
  line,
  mood = "idle",
  hopKey = 0,
}: {
  progress: HeroProgress;
  line: string;
  mood?: PipMood;
  hopKey?: number;
}) {
  return (
    <section aria-label="Your level" className="flex flex-col gap-3 rounded-3xl bg-accent p-4 text-accent-foreground">
      <div className="flex items-center gap-3">
        <Pip mood={mood} size={52} hopKey={hopKey} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold leading-tight">
            Level {p.level} · {p.name}
          </p>
          <p className="text-sm opacity-85">{line}</p>
        </div>
        <span
          className="flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-1.5 text-sm font-extrabold"
          title={`Streak: ${p.streakWeeks} ${p.streakWeeks === 1 ? "week" : "weeks"} in a row`}
        >
          <FlameIcon className="h-4 w-4 text-sun" />
          {p.streakWeeks} wk
          <span className="sr-only">streak</span>
        </span>
      </div>
      <div>
        <div className="mb-1.5 flex justify-between text-xs font-bold opacity-85">
          <span>{n(p.xp)} XP</span>
          <span>
            {n(p.toNext)} XP to level {p.level + 1}
          </span>
        </div>
        <div
          className="h-2.5 overflow-hidden rounded-full bg-white/20"
          role="progressbar"
          aria-label="XP toward the next level"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(p.progress * 100)}
        >
          <div className="h-full rounded-full bg-sun" style={{ width: `${Math.max(2, p.progress * 100)}%` }} />
        </div>
      </div>
    </section>
  );
}
