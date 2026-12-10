/**
 * Weekly recap maths. Pure functions. Everything here is about one parent's own
 * entries: nothing compares parents.
 */
import { categoryLabel } from "./categories";
import { addDays, formatLocalDate, startOfWeek } from "./time";

export const MILESTONES = [10, 50, 100, 250, 500] as const;

/**
 * Consecutive weeks, Monday to Sunday, with at least one entry. The current week
 * counts once it has an entry; until then the streak runs to last week, so it never
 * drops in the middle of a week. A missed week resets it to zero, quietly.
 */
export function weekStreak(doneDates: Iterable<string>, today: string): number {
  const weeks = new Set<string>();
  for (const d of doneDates) weeks.add(startOfWeek(d));
  let week = startOfWeek(today);
  if (!weeks.has(week)) week = addDays(week, -7);
  let streak = 0;
  while (weeks.has(week)) {
    streak += 1;
    week = addDays(week, -7);
  }
  return streak;
}

export function milestonesReached(total: number): number[] {
  return MILESTONES.filter((m) => total >= m);
}

export function nextMilestone(total: number): number | null {
  return MILESTONES.find((m) => total < m) ?? null;
}

export type RecapEntry = {
  category: string;
  /** Local date it was done. */
  date: string;
  childIds: string[];
  /** True when it was a planned item, false for "Did something else". */
  planned: boolean;
};

export type WeekSummary = {
  total: number;
  byCategory: { category: string; label: string; count: number }[];
  highlights: string[];
};

/** Totals and a few friendly highlights for one parent's week. */
export function summarizeWeek(entries: RecapEntry[], childNames: Map<string, string>): WeekSummary {
  const counts = new Map<string, number>();
  const perDay = new Map<string, number>();
  const kids = new Set<string>();
  let unplanned = 0;
  for (const e of entries) {
    counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
    perDay.set(e.date, (perDay.get(e.date) ?? 0) + 1);
    for (const id of e.childIds) if (childNames.has(id)) kids.add(id);
    if (!e.planned) unplanned += 1;
  }

  const byCategory = [...counts.entries()]
    .map(([category, count]) => ({ category, label: categoryLabel(category), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const highlights: string[] = [];
  if (entries.length > 0) {
    const [busiest, most] = [...perDay.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    if (perDay.size > 1 && most > 1) {
      highlights.push(`${formatLocalDate(busiest, { weekday: "long" })} was your fullest day, with ${most} things.`);
    }
    if (perDay.size >= 5) highlights.push(`You showed up on ${perDay.size} days this week.`);
    if (unplanned > 0) {
      highlights.push(
        `${unplanned} ${unplanned === 1 ? "thing wasn't" : "things weren't"} on the plan, and you handled ${unplanned === 1 ? "it" : "them"} anyway.`,
      );
    }
    const names = [...kids].map((id) => childNames.get(id)!).sort();
    if (names.length > 0) {
      const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
      highlights.push(`You looked after ${list}.`);
    }
    const top = byCategory[0];
    if (top && top.count >= 3) highlights.push(`${top.label} came up most, ${top.count} times.`);
  }

  return { total: entries.length, byCategory, highlights };
}
