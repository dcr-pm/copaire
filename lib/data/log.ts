import "server-only";
import { isCategory, type CategoryKey } from "@/lib/categories";
import type { LogFilters } from "@/lib/log";
import { addDays, zonedToUtc } from "@/lib/time";
import { getSession } from "./session";
import type { Child, Household, Member } from "./types";

export type LogEntry = {
  id: string;
  category: CategoryKey;
  /** The planned item's name, when it had one. */
  title: string | null;
  children: Child[];
  childIds: string[];
  doneBy: Member | null;
  mine: boolean;
  doneAt: Date;
  scheduledFor: Date | null;
  note: string | null;
  edited: boolean;
};

type Row = {
  id: string;
  category: string;
  child_ids: string[];
  done_by_member_id: string | null;
  done_at: string;
  scheduled_for: string | null;
  note: string | null;
  edited_at: string | null;
  item: { title: string | null } | null;
};

/** Enough for months of a busy family; the screen says when there are more. */
export const LOG_LIMIT = 1000;

/** Completed entries matching the filters, newest first. */
export async function getLog(household: Household, f: LogFilters): Promise<{ entries: LogEntry[]; more: boolean }> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const tz = household.family.timeZone;

  let q = session.supabase
    .from("completion")
    .select("id, category, child_ids, done_by_member_id, done_at, scheduled_for, note, edited_at, item(title)")
    .eq("family_id", household.family.id)
    .gte("done_at", zonedToUtc(f.from, "00:00", tz).toISOString())
    .lt("done_at", zonedToUtc(addDays(f.to, 1), "00:00", tz).toISOString())
    .order("done_at", { ascending: false })
    .limit(LOG_LIMIT + 1);
  if (f.person) q = q.eq("done_by_member_id", f.person);
  if (f.child) q = q.contains("child_ids", [f.child]);
  if (f.category) q = q.eq("category", f.category);

  const { data, error } = await q;
  if (error) throw new Error("Could not load the log");

  const memberById = new Map(household.members.map((m) => [m.id, m]));
  const childById = new Map(household.children.map((c) => [c.id, c]));
  const rows = data as unknown as Row[];
  return {
    more: rows.length > LOG_LIMIT,
    entries: rows.slice(0, LOG_LIMIT).map((r) => ({
      id: r.id,
      category: isCategory(r.category) ? r.category : "other",
      title: r.item?.title ?? null,
      children: r.child_ids.map((id) => childById.get(id)).filter((c) => c !== undefined),
      childIds: r.child_ids,
      doneBy: r.done_by_member_id ? memberById.get(r.done_by_member_id) ?? null : null,
      mine: r.done_by_member_id === household.me.id,
      doneAt: new Date(r.done_at),
      scheduledFor: r.scheduled_for ? new Date(r.scheduled_for) : null,
      note: r.note,
      edited: r.edited_at !== null,
    })),
  };
}

/** One of your own entries, for the edit screen. */
export async function getMyEntry(
  household: Household,
  id: string,
): Promise<{ id: string; category: CategoryKey; childIds: string[]; note: string | null; doneAt: Date; title: string | null } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const { data, error } = await session.supabase
    .from("completion")
    .select("id, category, child_ids, note, done_at, item(title)")
    .eq("id", id)
    .eq("family_id", household.family.id)
    .eq("done_by_member_id", household.me.id)
    .maybeSingle();
  if (error) throw new Error("Could not load entry");
  if (!data) return null;
  const r = data as unknown as { id: string; category: string; child_ids: string[]; note: string | null; done_at: string; item: { title: string | null } | null };
  return {
    id: r.id,
    category: isCategory(r.category) ? r.category : "other",
    childIds: r.child_ids,
    note: r.note,
    doneAt: new Date(r.done_at),
    title: r.item?.title ?? null,
  };
}
