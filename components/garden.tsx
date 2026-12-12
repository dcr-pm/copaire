import type { GardenLevel } from "@/lib/game";
import { GardenLevelBar } from "./game";

const BLOOMS = ["#ff8fa3", "#ffd166", "#9ad0ff", "#c7a6ff", "#ff9f6b"];
const MAX_PLOTS = 10;

/**
 * The family garden: one flower for each thing done today, by anyone.
 * It never wilts. Empty plots are just soil.
 */
export function Garden({ done, total, level }: { done: number; total: number; level: GardenLevel }) {
  const plots = Math.min(Math.max(total, done, 3), MAX_PLOTS);
  const flowers = Math.min(done, plots);
  const label =
    done === 0
      ? "Mark something done to plant today's first flower."
      : `${done} ${done === 1 ? "flower" : "flowers"} today. Every done item grows one.`;

  return (
    <section aria-label="Family garden" className="flex flex-col gap-3 rounded-3xl bg-surface px-4 py-3">
      <div className="flex items-center gap-3">
      <div className="flex h-10 shrink-0 items-end gap-1" aria-hidden="true">
        {Array.from({ length: plots }, (_, i) =>
          i < flowers ? (
            <svg key={i} className="flower-pop" width="20" height="35" viewBox="0 0 22 32">
              <path d="M11 32V14" stroke="var(--leaf)" strokeWidth="3" strokeLinecap="round" />
              <ellipse cx="6" cy="16" rx="6" ry="4" fill="var(--leaf)" />
              <circle cx="11" cy="7" r="6" fill={BLOOMS[i % BLOOMS.length]} />
            </svg>
          ) : (
            <svg key={i} width="20" height="35" viewBox="0 0 22 32">
              <ellipse cx="11" cy="29" rx="7" ry="3" fill="var(--border)" />
            </svg>
          ),
        )}
      </div>
      <p className="text-sm leading-snug">
        <span className="font-bold">Family garden</span>
        <br />
        <span className="text-muted">{label}</span>
      </p>
      </div>
      <GardenLevelBar garden={level} />
    </section>
  );
}
