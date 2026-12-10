import "server-only";
import { addDays, dayBounds, localDate } from "@/lib/time";
import { isCategory } from "@/lib/categories";
import { loadPlanned, resolve } from "./occurrences";
import { getSession } from "./session";
import type { Household, Member, QuickAddEntry, TodayView } from "./types";

type CompletionRow = {
  id: string;
  item_id: string | null;
  category: string;
  child_ids: string[];
  done_by_member_id: string | null;
  done_at: string;
  note: string | null;
};

const UPCOMING_COUNT = 3;
const UPCOMING_WINDOW_DAYS = 60;

export async function getTodayView(household: Household): Promise<TodayView> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const { supabase } = session;
  const tz = household.family.timeZone;
  const now = new Date();
  const today = localDate(now, tz);
  const tomorrow = addDays(today, 1);
  const { start, end } = dayBounds(now, tz);

  const [todayPlanned, laterPlanned, quickAdds] = await Promise.all([
    loadPlanned(supabase, household, today, tomorrow),
    loadPlanned(supabase, household, tomorrow, addDays(tomorrow, UPCOMING_WINDOW_DAYS)),
    // Unplanned things done today.
    supabase
      .from("completion")
      .select("id, item_id, category, child_ids, done_by_member_id, done_at, note")
      .eq("family_id", household.family.id)
      .is("item_id", null)
      .gte("done_at", start.toISOString())
      .lt("done_at", end.toISOString())
      .order("done_at"),
  ]);
  if (quickAdds.error) throw new Error("Could not load today");

  const upcoming = laterPlanned.filter((p) => p.status === "planned").slice(0, UPCOMING_COUNT);
  const [items, upcomingItems] = await Promise.all([
    resolve(supabase, household, todayPlanned),
    resolve(supabase, household, upcoming),
  ]);

  const memberById = new Map(household.members.map((m) => [m.id, m]));
  const childById = new Map(household.children.map((c) => [c.id, c]));
  const member = (id: string | null): Member | null => (id ? memberById.get(id) ?? null : null);

  const otherToday: QuickAddEntry[] = (quickAdds.data as CompletionRow[]).map((c) => ({
    id: c.id,
    category: isCategory(c.category) ? c.category : "other",
    children: c.child_ids.map((id) => childById.get(id)).filter((x) => x !== undefined),
    doneAt: new Date(c.done_at),
    doneBy: member(c.done_by_member_id),
    mine: c.done_by_member_id === household.me.id,
    note: c.note,
  }));

  return { household, now, items, otherToday, upcoming: upcomingItems };
}
