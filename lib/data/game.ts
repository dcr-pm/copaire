import "server-only";
import { badges, gardenLevel, weeklyGoal, type Badge, type GameEntry, type GardenLevel, type WeeklyGoal } from "@/lib/game";
import { weekStreak } from "@/lib/recap";
import { addDays, localDate, localTime, startOfWeek, zonedToUtc } from "@/lib/time";
import { getSession } from "./session";
import type { Household } from "./types";

/** Ten years of one busy parent's entries is still well under this. */
const MY_ENTRY_LIMIT = 20000;

export type Game = {
  /** Shared: the whole family's garden, including circle boosts. Never split by parent. */
  garden: GardenLevel;
  /** Shared: flowers the family grew this week. */
  weekFlowers: number;
  /** Personal, seen only by the signed-in parent. */
  badges: Badge[];
  /** Personal badges earned today. */
  newToday: Badge[];
  goal: WeeklyGoal;
  streak: number;
};

/**
 * The game layer for the signed-in parent. Badges, the goal and the streak come from
 * their own entries only; the garden counts the whole family together.
 */
export async function getGame(household: Household): Promise<Game> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const tz = household.family.timeZone;
  const fid = household.family.id;
  const today = localDate(new Date(), tz);
  const weekFrom = zonedToUtc(startOfWeek(today), "00:00", tz).toISOString();
  const weekTo = zonedToUtc(addDays(startOfWeek(today), 7), "00:00", tz).toISOString();

  const [mine, family, week] = await Promise.all([
    session.supabase
      .from("completion")
      .select("done_at, category, item_id")
      .eq("family_id", fid)
      .eq("done_by_member_id", household.me.id)
      .order("done_at", { ascending: false })
      .limit(MY_ENTRY_LIMIT),
    // Every logged entry, plus garden boosts from the family circle on logged days.
    session.supabase.rpc("circle_garden", { fid, since: today }),
    session.supabase
      .from("completion")
      .select("id", { count: "exact", head: true })
      .eq("family_id", fid)
      .gte("done_at", weekFrom)
      .lt("done_at", weekTo),
  ]);
  if (mine.error || family.error || week.error) throw new Error("Could not load the garden");

  const entries: GameEntry[] = (mine.data as { done_at: string; category: string; item_id: string | null }[]).map((r) => {
    const at = new Date(r.done_at);
    const [h, m] = localTime(at, tz).split(":").map(Number);
    return { date: localDate(at, tz), minutes: h * 60 + m, category: r.category, planned: r.item_id !== null };
  });
  const list = badges(entries);
  const dates = entries.map((x) => x.date);

  return {
    garden: gardenLevel(Number((family.data as { flowers: number }[] | null)?.[0]?.flowers ?? 0)),
    weekFlowers: week.count ?? 0,
    badges: list,
    newToday: list.filter((b) => b.earnedOn === today),
    goal: weeklyGoal(dates, today),
    streak: weekStreak(dates, today),
  };
}
