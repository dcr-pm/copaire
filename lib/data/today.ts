import "server-only";
import { addDays, dayBounds, localDate, zonedToUtc } from "@/lib/time";
import { isCategory, type CategoryKey } from "@/lib/categories";
import { getSession } from "./session";
import type { Household, Member, QuickAddEntry, TodayItem, TodayView } from "./types";

type CompletionRow = {
  id: string;
  item_id: string | null;
  category: string;
  child_ids: string[];
  done_by_member_id: string | null;
  done_at: string;
  note: string | null;
};

type ItemRow = {
  id: string;
  category: string;
  title: string | null;
  child_ids: string[];
  starts_at: string;
  responsible_member_id: string | null;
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
  const { start, end } = dayBounds(now, tz);
  const windowEnd = zonedToUtc(addDays(localDate(now, tz), UPCOMING_WINDOW_DAYS), "00:00", tz);

  const [itemsRes, upcomingRes, completionsRes] = await Promise.all([
    supabase
      .from("item")
      .select("id, category, title, child_ids, starts_at, responsible_member_id, note")
      .eq("family_id", household.family.id)
      .gte("starts_at", start.toISOString())
      .lt("starts_at", end.toISOString())
      .order("starts_at"),
    supabase
      .from("item")
      .select("id, category, title, child_ids, starts_at, responsible_member_id, note")
      .eq("family_id", household.family.id)
      .gte("starts_at", end.toISOString())
      .lt("starts_at", windowEnd.toISOString())
      .order("starts_at")
      .limit(UPCOMING_COUNT),
    // Completions for today's items, plus anything done today.
    supabase
      .from("completion")
      .select("id, item_id, category, child_ids, done_by_member_id, done_at, note")
      .eq("family_id", household.family.id)
      .gte("done_at", start.toISOString())
      .lt("done_at", end.toISOString())
      .order("done_at"),
  ]);
  if (itemsRes.error || upcomingRes.error || completionsRes.error) {
    throw new Error("Could not load today");
  }

  const items = itemsRes.data as ItemRow[];
  let completions = completionsRes.data as CompletionRow[];

  // An item planned for today may have been marked done earlier (e.g. the night before).
  const seen = new Set(completions.map((c) => c.item_id).filter(Boolean));
  const missing = items.map((i) => i.id).filter((id) => !seen.has(id));
  if (missing.length > 0) {
    const { data, error } = await supabase
      .from("completion")
      .select("id, item_id, category, child_ids, done_by_member_id, done_at, note")
      .in("item_id", missing);
    if (error) throw new Error("Could not load today");
    completions = completions.concat(data as CompletionRow[]);
  }

  const memberById = new Map(household.members.map((m) => [m.id, m]));
  const childById = new Map(household.children.map((c) => [c.id, c]));
  const member = (id: string | null): Member | null => (id ? memberById.get(id) ?? null : null);
  const kids = (ids: string[]) => ids.map((id) => childById.get(id)).filter((c) => c !== undefined);
  const cat = (c: string): CategoryKey => (isCategory(c) ? c : "other");
  const byItem = new Map(completions.filter((c) => c.item_id).map((c) => [c.item_id as string, c]));

  const toItem = (row: ItemRow): TodayItem => {
    const c = byItem.get(row.id);
    return {
      id: row.id,
      category: cat(row.category),
      title: row.title,
      startsAt: new Date(row.starts_at),
      children: kids(row.child_ids),
      responsible: member(row.responsible_member_id),
      note: row.note,
      completion: c
        ? {
            id: c.id,
            doneAt: new Date(c.done_at),
            doneBy: member(c.done_by_member_id),
            mine: c.done_by_member_id === household.me.id,
          }
        : null,
    };
  };

  const otherToday: QuickAddEntry[] = completions
    .filter((c) => c.item_id === null)
    .map((c) => ({
      id: c.id,
      category: cat(c.category),
      children: kids(c.child_ids),
      doneAt: new Date(c.done_at),
      doneBy: member(c.done_by_member_id),
      mine: c.done_by_member_id === household.me.id,
      note: c.note,
    }));

  return {
    household,
    now,
    items: items.map(toItem),
    otherToday,
    upcoming: (upcomingRes.data as ItemRow[]).map(toItem),
  };
}
