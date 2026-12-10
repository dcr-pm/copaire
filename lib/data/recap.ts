import "server-only";
import { addDays, localDate, zonedToUtc } from "@/lib/time";
import { getSession } from "./session";
import type { Household } from "./types";

export type MyEntry = { category: string; doneAt: Date; childIds: string[]; planned: boolean };

/** How far back the streak looks. Ten years of weeks is plenty. */
const STREAK_LOOKBACK_DAYS = 3650;

/**
 * The signed-in parent's own entries: this week's in full, and the local dates of
 * every earlier one for the streak and milestones. Nobody else's are counted.
 */
export async function getMyRecapData(
  household: Household,
  weekStart: string,
): Promise<{ week: MyEntry[]; doneDates: string[]; total: number }> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const tz = household.family.timeZone;
  const fid = household.family.id;
  const me = household.me.id;
  const from = zonedToUtc(weekStart, "00:00", tz).toISOString();
  const to = zonedToUtc(addDays(weekStart, 7), "00:00", tz).toISOString();
  const since = zonedToUtc(addDays(localDate(new Date(), tz), -STREAK_LOOKBACK_DAYS), "00:00", tz).toISOString();

  const [week, all, count] = await Promise.all([
    session.supabase
      .from("completion")
      .select("category, done_at, child_ids, item_id")
      .eq("family_id", fid)
      .eq("done_by_member_id", me)
      .gte("done_at", from)
      .lt("done_at", to)
      .order("done_at"),
    session.supabase
      .from("completion")
      .select("done_at")
      .eq("family_id", fid)
      .eq("done_by_member_id", me)
      .gte("done_at", since)
      .order("done_at", { ascending: false })
      .limit(20000),
    session.supabase
      .from("completion")
      .select("id", { count: "exact", head: true })
      .eq("family_id", fid)
      .eq("done_by_member_id", me),
  ]);
  if (week.error || all.error || count.error) throw new Error("Could not load your recap");

  return {
    week: (week.data as { category: string; done_at: string; child_ids: string[]; item_id: string | null }[]).map((r) => ({
      category: r.category,
      doneAt: new Date(r.done_at),
      childIds: r.child_ids,
      planned: r.item_id !== null,
    })),
    doneDates: [...new Set((all.data as { done_at: string }[]).map((r) => localDate(new Date(r.done_at), tz)))],
    total: count.count ?? 0,
  };
}
