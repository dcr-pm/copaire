import "server-only";
import { weekStreak } from "@/lib/recap";
import { localDate } from "@/lib/time";
import { levelFor, totalXp, type Level, type XpEntry } from "@/lib/xp";
import { getSession } from "./session";
import type { Household } from "./types";

type Row = { done_at: string; scheduled_for: string | null; category: string };

/** Enough for years of daily use. */
const MAX_ROWS = 20000;

/** Every entry a parent has recorded, in the shape the XP maths needs. */
export async function loadXpEntries(household: Household, memberId: string): Promise<XpEntry[]> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const { data, error } = await session.supabase
    .from("completion")
    .select("done_at, scheduled_for, category")
    .eq("family_id", household.family.id)
    .eq("done_by_member_id", memberId)
    .order("done_at", { ascending: false })
    .limit(MAX_ROWS);
  if (error) throw new Error("Could not load your progress");
  return (data as Row[]).map((r) => ({
    doneAt: new Date(r.done_at),
    scheduledFor: r.scheduled_for ? new Date(r.scheduled_for) : null,
    category: r.category,
  }));
}

export type MyProgress = Level & { streakWeeks: number };

/** The signed-in parent's own XP, level and streak. Private to them (XP-5). */
export async function getMyProgress(household: Household): Promise<MyProgress> {
  const tz = household.family.timeZone;
  const entries = await loadXpEntries(household, household.me.id);
  const xp = totalXp(entries, tz, household.family.lateWindowMinutes);
  const streakWeeks = weekStreak(
    entries.map((e) => localDate(e.doneAt, tz)),
    localDate(new Date(), tz),
  );
  return { ...levelFor(xp), streakWeeks };
}
