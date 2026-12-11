import "server-only";
import { localDate } from "@/lib/time";
import { teamWeek, type TeamWeek } from "@/lib/team";
import { getSession } from "./session";
import type { Household } from "./types";

const MAX_ROWS = 20000;

/** The family's shared week: everything anyone marked done or logged counts together (TEAM-1). */
export async function getTeamWeek(household: Household): Promise<TeamWeek> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const tz = household.family.timeZone;
  const { data, error } = await session.supabase
    .from("completion")
    .select("done_at, category")
    .eq("family_id", household.family.id)
    .order("done_at", { ascending: false })
    .limit(MAX_ROWS);
  if (error) throw new Error("Could not load the family goal");
  const entries = (data as { done_at: string; category: string }[]).map((r) => ({
    date: localDate(new Date(r.done_at), tz),
    category: r.category,
  }));
  return teamWeek(entries, localDate(new Date(), tz), household.family.weeklyGoal);
}
