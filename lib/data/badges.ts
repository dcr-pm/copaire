import "server-only";
import { badgeViews, newlyEarned, type BadgeView } from "@/lib/badges";
import { localDate } from "@/lib/time";
import { isOnTime } from "@/lib/xp";
import { loadXpEntries } from "./game";
import { getSession } from "./session";
import type { Household } from "./types";

export type MyBadge = BadgeView & { earnedAt: Date | null };

/**
 * The signed-in parent's badges. Any badge reached for the first time gets its earned
 * date stored now, once, so it is never earned twice or lost later (AWD-4).
 */
export async function getMyBadges(household: Household): Promise<MyBadge[]> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const { supabase } = session;
  const fid = household.family.id;
  const me = household.me.id;
  const tz = household.family.timeZone;

  const [entries, expenses, items, stored] = await Promise.all([
    loadXpEntries(household, me),
    supabase.from("expense").select("id", { count: "exact", head: true }).eq("family_id", fid).eq("created_by", me),
    supabase
      .from("item")
      .select("id", { count: "exact", head: true })
      .eq("family_id", fid)
      .eq("created_by", me)
      .is("series_id", null),
    supabase.from("badge_award").select("badge_key, earned_at").eq("member_id", me),
  ]);
  if (expenses.error || items.error || stored.error) throw new Error("Could not load your badges");

  const byCategory: Record<string, number> = {};
  let onTimeDropOffs = 0;
  for (const e of entries) {
    byCategory[e.category] = (byCategory[e.category] ?? 0) + 1;
    if (e.category === "drop_off" && isOnTime(e, household.family.lateWindowMinutes)) onTimeDropOffs += 1;
  }
  const views = badgeViews({
    doneDates: entries.map((e) => localDate(e.doneAt, tz)),
    byCategory,
    onTimeDropOffs,
    expensesLogged: expenses.count ?? 0,
    itemsAdded: items.count ?? 0,
  });

  const earned = new Map((stored.data as { badge_key: string; earned_at: string }[]).map((r) => [r.badge_key, new Date(r.earned_at)]));
  const fresh = newlyEarned(views, new Set(earned.keys()));
  if (fresh.length > 0) {
    const { data, error } = await supabase
      .from("badge_award")
      .upsert(
        fresh.map((key) => ({ family_id: fid, member_id: me, badge_key: key })),
        { onConflict: "member_id,badge_key", ignoreDuplicates: true },
      )
      .select("badge_key, earned_at");
    if (error) throw new Error("Could not save your badges");
    for (const r of (data ?? []) as { badge_key: string; earned_at: string }[]) earned.set(r.badge_key, new Date(r.earned_at));
  }

  return views.map((v) => ({ ...v, earnedAt: earned.get(v.key) ?? null }));
}
