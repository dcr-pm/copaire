/**
 * Personal badges (AWD-2). Pure: works out which badges a parent has earned, and how
 * close they are to the rest. Badges are private to the parent who earns them.
 */
import { addDays, startOfWeek, weekdayIndex } from "./time";

export type BadgeStats = {
  /** Local dates of every entry the parent recorded. */
  doneDates: string[];
  /** Entries by category. */
  byCategory: Record<string, number>;
  /** Drop-offs marked done on time. */
  onTimeDropOffs: number;
  expensesLogged: number;
  /** Items the parent added to the calendar (a repeating item counts once). */
  itemsAdded: number;
};

export type BadgeDef = {
  key: string;
  name: string;
  /** What it takes, shown before it is earned. */
  goal: string;
  target: number;
  progress: (s: BadgeStats) => number;
};

/** Longest run of consecutive weeks with something done. */
export function longestWeekStreak(dates: string[]): number {
  const weeks = [...new Set(dates.map(startOfWeek))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const w of weeks) {
    run = prev && addDays(prev, 7) === w ? run + 1 : 1;
    best = Math.max(best, run);
    prev = w;
  }
  return best;
}

/** Most things done in one Saturday-and-Sunday weekend. */
export function bestWeekend(dates: string[]): number {
  const perWeekend = new Map<string, number>();
  for (const d of dates) {
    const i = weekdayIndex(d);
    if (i < 5) continue;
    const w = startOfWeek(d);
    perWeekend.set(w, (perWeekend.get(w) ?? 0) + 1);
  }
  return Math.max(0, ...perWeekend.values());
}

export const BADGES: BadgeDef[] = [
  { key: "first_10", name: "First 10", goal: "10 things done", target: 10, progress: (s) => s.doneDates.length },
  { key: "club_50", name: "50 club", goal: "50 things done", target: 50, progress: (s) => s.doneDates.length },
  { key: "century", name: "Century", goal: "100 things done", target: 100, progress: (s) => s.doneDates.length },
  { key: "quarter_mark", name: "Quarter mark", goal: "250 things done", target: 250, progress: (s) => s.doneDates.length },
  { key: "streak_9", name: "9-week streak", goal: "9 weeks in a row", target: 9, progress: (s) => longestWeekStreak(s.doneDates) },
  { key: "streak_26", name: "Half-year streak", goal: "26 weeks in a row", target: 26, progress: (s) => longestWeekStreak(s.doneDates) },
  { key: "early_bird", name: "Early bird", goal: "10 on-time drop-offs", target: 10, progress: (s) => s.onTimeDropOffs },
  { key: "bedtime_boss", name: "Bedtime boss", goal: "20 bedtimes", target: 20, progress: (s) => s.byCategory.bedtime ?? 0 },
  { key: "weekend_warrior", name: "Weekend warrior", goal: "9 things in one weekend", target: 9, progress: (s) => bestWeekend(s.doneDates) },
  { key: "receipt_keeper", name: "Receipt keeper", goal: "10 expenses logged", target: 10, progress: (s) => s.expensesLogged },
  { key: "sick_day_hero", name: "Sick day hero", goal: "Care for a sick day", target: 1, progress: (s) => s.byCategory.sick_day ?? 0 },
  { key: "planner", name: "Planner", goal: "10 events added", target: 10, progress: (s) => s.itemsAdded },
];

export type BadgeView = {
  key: string;
  name: string;
  goal: string;
  target: number;
  current: number;
  /** Earned now by the numbers, whether or not it has been recorded yet. */
  reached: boolean;
};

export function badgeViews(stats: BadgeStats): BadgeView[] {
  return BADGES.map((b) => {
    const current = Math.min(b.target, b.progress(stats));
    return { key: b.key, name: b.name, goal: b.goal, target: b.target, current, reached: current >= b.target };
  });
}

/** Badges reached by the numbers that have no stored earned date yet (AWD-4). */
export function newlyEarned(views: BadgeView[], stored: ReadonlySet<string>): string[] {
  return views.filter((v) => v.reached && !stored.has(v.key)).map((v) => v.key);
}
