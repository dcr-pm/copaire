import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isCategory } from "@/lib/categories";
import { expandOccurrences, type ItemRecord, type Planned } from "@/lib/occurrences";
import { describeRule } from "@/lib/recurrence";
import { zonedToUtc } from "@/lib/time";
import { getSession } from "./session";
import type { Household, Member, Occurrence } from "./types";

export const ITEM_COLUMNS =
  "id, category, title, child_ids, starts_at, responsible_member_id, note, recurrence_rule, series_id, occurrence_date, status";

type CompletionRow = { id: string; item_id: string; done_by_member_id: string | null; done_at: string };

/** Planned occurrences for local dates in [from, to), with who did them. */
export async function loadOccurrences(household: Household, from: string, to: string): Promise<Occurrence[]> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const planned = await loadPlanned(session.supabase, household, from, to);
  return resolve(session.supabase, household, planned);
}

export async function loadPlanned(
  supabase: SupabaseClient,
  household: Household,
  from: string,
  to: string,
): Promise<Planned[]> {
  const tz = household.family.timeZone;
  const fromUtc = zonedToUtc(from, "00:00", tz).toISOString();
  const toUtc = zonedToUtc(to, "00:00", tz).toISOString();
  const fid = household.family.id;

  const [inRange, overrides, series] = await Promise.all([
    // One-off items and stored occurrences that fall in the range.
    supabase
      .from("item")
      .select(ITEM_COLUMNS)
      .eq("family_id", fid)
      .is("recurrence_rule", null)
      .gte("starts_at", fromUtc)
      .lt("starts_at", toUtc),
    // Stored occurrences for dates in the range, even if they were moved out of it.
    supabase
      .from("item")
      .select(ITEM_COLUMNS)
      .eq("family_id", fid)
      .not("series_id", "is", null)
      .gte("occurrence_date", from)
      .lt("occurrence_date", to),
    // Every series that has started by the end of the range. Ended ones produce nothing.
    supabase
      .from("item")
      .select(ITEM_COLUMNS)
      .eq("family_id", fid)
      .not("recurrence_rule", "is", null)
      .lt("starts_at", toUtc),
  ]);
  if (inRange.error || overrides.error || series.error) throw new Error("Could not load items");

  const byId = new Map<string, ItemRecord>();
  for (const row of [...(inRange.data ?? []), ...(overrides.data ?? []), ...(series.data ?? [])]) {
    byId.set(row.id, row as ItemRecord);
  }
  return expandOccurrences([...byId.values()], from, to, tz);
}

/** Adds names and completions to planned occurrences. */
export async function resolve(
  supabase: SupabaseClient,
  household: Household,
  planned: Planned[],
): Promise<Occurrence[]> {
  const ids = planned.map((p) => p.itemId).filter((id): id is string => id !== null);
  const completions = new Map<string, CompletionRow>();
  // Chunk to keep the request address short.
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await supabase
      .from("completion")
      .select("id, item_id, done_by_member_id, done_at")
      .in("item_id", ids.slice(i, i + 100));
    if (error) throw new Error("Could not load items");
    for (const c of data as CompletionRow[]) completions.set(c.item_id, c);
  }

  const memberById = new Map(household.members.map((m) => [m.id, m]));
  const childById = new Map(household.children.map((c) => [c.id, c]));
  const member = (id: string | null): Member | null => (id ? memberById.get(id) ?? null : null);

  return planned.map((p) => {
    const c = p.itemId ? completions.get(p.itemId) : undefined;
    return {
      id: p.key,
      date: p.date,
      category: isCategory(p.category) ? p.category : "other",
      title: p.title,
      startsAt: p.startsAt,
      children: p.childIds.map((id) => childById.get(id)).filter((x) => x !== undefined),
      responsible: member(p.responsibleId),
      note: p.note,
      status: p.status,
      repeats: p.rule ? describeRule(p.rule) : null,
      completion: c
        ? {
            id: c.id,
            doneAt: new Date(c.done_at),
            doneBy: member(c.done_by_member_id),
            mine: c.done_by_member_id === household.me.id,
          }
        : null,
    };
  });
}
