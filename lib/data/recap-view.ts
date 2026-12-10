import "server-only";
import { milestonesReached, nextMilestone, summarizeWeek, weekStreak, type WeekSummary } from "@/lib/recap";
import { addDays, isLocalDate, localDate, startOfWeek } from "@/lib/time";
import { getMyRecapData } from "./recap";
import type { Household } from "./types";

export type MyRecap = WeekSummary & {
  weekStart: string;
  isThisWeek: boolean;
  streak: number;
  allTime: number;
  reached: number[];
  next: number | null;
};

/** Reads the week from the address: any date in it, never later than this week. */
export function weekFrom(raw: unknown, timeZone: string): { weekStart: string; thisWeek: string } {
  const thisWeek = startOfWeek(localDate(new Date(), timeZone));
  const asked = isLocalDate(raw) ? startOfWeek(raw) : thisWeek;
  return { weekStart: asked > thisWeek ? thisWeek : asked, thisWeek };
}

export async function getMyRecap(household: Household, weekStart: string): Promise<MyRecap> {
  const tz = household.family.timeZone;
  const today = localDate(new Date(), tz);
  const { week, doneDates, total } = await getMyRecapData(household, weekStart);
  const summary = summarizeWeek(
    week.map((e) => ({ category: e.category, date: localDate(e.doneAt, tz), childIds: e.childIds, planned: e.planned })),
    new Map(household.children.map((c) => [c.id, c.name])),
  );
  // The streak shown for a past week is the streak as it stood at the end of that week.
  const asOf = weekStart === startOfWeek(today) ? today : addDays(weekStart, 6);
  return {
    ...summary,
    weekStart,
    isThisWeek: weekStart === startOfWeek(today),
    streak: weekStreak(doneDates.filter((d) => d <= asOf), asOf),
    allTime: total,
    reached: milestonesReached(total),
    next: nextMilestone(total),
  };
}
