/**
 * Same team: the family's shared weekly goal (TEAM-1 to TEAM-3). Pure functions.
 * Everything anyone does counts together. Nothing here splits by parent.
 */
import { categoryLabel } from "./categories";
import { addDays, startOfWeek } from "./time";
import { weekStreak } from "./recap";

export const DEFAULT_WEEKLY_GOAL = 40;
/** How many past weeks "goals hit" looks at. */
export const GOAL_HISTORY_WEEKS = 8;

export type TeamEntry = { date: string; category: string };

export type TeamWeek = {
  goal: number;
  done: number;
  /** 0 to 1, capped at 1. */
  progress: number;
  byCategory: { category: string; label: string; count: number }[];
  streakWeeks: number;
  /** Weekly goals hit in the last 8 full weeks. */
  goalsHit: number;
  goalWeeks: number;
};

export function teamWeek(entries: TeamEntry[], today: string, goal: number): TeamWeek {
  const thisWeek = startOfWeek(today);
  const perWeek = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const e of entries) {
    const w = startOfWeek(e.date);
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
    if (w === thisWeek) counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
  }
  const done = perWeek.get(thisWeek) ?? 0;
  let goalsHit = 0;
  for (let i = 1; i <= GOAL_HISTORY_WEEKS; i++) {
    if ((perWeek.get(addDays(thisWeek, -7 * i)) ?? 0) >= goal) goalsHit += 1;
  }
  return {
    goal,
    done,
    progress: goal > 0 ? Math.min(1, done / goal) : 0,
    byCategory: [...counts.entries()]
      .map(([category, count]) => ({ category, label: categoryLabel(category), count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    streakWeeks: weekStreak(
      entries.map((e) => e.date),
      today,
    ),
    goalsHit,
    goalWeeks: GOAL_HISTORY_WEEKS,
  };
}

/** "29 of 40 things done together" */
export function goalLine(done: number, goal: number): string {
  return `${done} of ${goal} ${goal === 1 ? "thing" : "things"} done together`;
}
