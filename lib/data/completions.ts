import "server-only";
import type { CategoryKey } from "@/lib/categories";
import { parseOccurrenceKey } from "@/lib/occurrences";
import { entryXp, XP_QUICK_ADD } from "@/lib/xp";
import { ensureItem } from "./items";
import { getSession } from "./session";
import { UserFacingError, type Household } from "./types";

/** How long after marking done the server still accepts an undo. A little longer than the button shows. */
export const UNDO_GRACE_SECONDS = 30;

/** A new entry and the XP it earned, for the confirmation. XP is never stored. */
export type Recorded = { id: string; xp: number };

/**
 * Records that the signed-in parent did a planned occurrence. The server sets the time.
 * `key` is an occurrence key, so a repeating item's occurrence is stored first if needed.
 */
export async function markItemDone(household: Household, key: string): Promise<Recorded> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const { supabase } = session;

  const ref = parseOccurrenceKey(key);
  if (!ref) throw new UserFacingError("That item no longer exists. Refresh the page to see the latest.");
  const item = await ensureItem(household, ref);
  if (item.status === "cancelled") {
    throw new UserFacingError("That item was removed from the calendar. Refresh the page to see the latest.");
  }
  if (item.status === "skipped") {
    // Done after all: it was not skipped.
    const { error } = await supabase.from("item").update({ status: "planned" }).eq("id", item.id);
    if (error) throw new Error("Could not mark done");
  }

  const { data, error } = await supabase
    .from("completion")
    .insert({
      family_id: household.family.id,
      item_id: item.id,
      category: item.category,
      child_ids: item.child_ids,
      done_by_member_id: household.me.id,
      scheduled_for: item.starts_at,
    })
    .select("id, done_at, scheduled_for, category")
    .single();
  if (error) {
    // Unique index on item_id: someone already marked it done.
    if (error.code === "23505") throw new UserFacingError("This was already marked done.");
    throw new Error("Could not mark done");
  }
  const xp = entryXp(
    { doneAt: new Date(data.done_at), scheduledFor: data.scheduled_for ? new Date(data.scheduled_for) : null, category: data.category },
    household.family.lateWindowMinutes,
  );
  return { id: data.id, xp };
}

/** Logs something unplanned that the signed-in parent just did. */
export async function quickAdd(
  household: Household,
  input: { category: CategoryKey; childIds: string[]; note: string | null },
): Promise<Recorded> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const { data, error } = await session.supabase
    .from("completion")
    .insert({
      family_id: household.family.id,
      item_id: null,
      category: input.category,
      child_ids: input.childIds,
      done_by_member_id: household.me.id,
      note: input.note,
    })
    .select("id")
    .single();
  if (error) throw new Error("Could not save");
  return { id: data.id, xp: XP_QUICK_ADD };
}

/** Removes a completion the signed-in parent just recorded. */
export async function undoCompletion(household: Household, completionId: string): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const since = new Date(Date.now() - UNDO_GRACE_SECONDS * 1000).toISOString();
  // Row-level security also limits deletes to the person who recorded it.
  const { data, error } = await session.supabase
    .from("completion")
    .delete()
    .eq("id", completionId)
    .eq("done_by_member_id", household.me.id)
    .gte("done_at", since)
    .select("id");
  if (error) throw new Error("Could not undo");
  if (!data || data.length === 0) throw new UserFacingError("It is too late to undo this one.");
}

/** Changes what, for whom, or the note on one of your own entries. The time never changes. */
export async function editCompletion(
  household: Household,
  completionId: string,
  input: { category: CategoryKey; childIds: string[]; note: string | null },
): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  // Row-level security also limits edits to the person who recorded it.
  const { data, error } = await session.supabase
    .from("completion")
    .update({ category: input.category, child_ids: input.childIds, note: input.note })
    .eq("id", completionId)
    .eq("done_by_member_id", household.me.id)
    .select("id");
  if (error) throw new Error("Could not save entry");
  if (!data || data.length === 0) throw new UserFacingError("Only the person who did this can change it.");
}

/** Removes one of your own entries from the log. A planned item it belonged to shows as not done again. */
export async function removeCompletion(household: Household, completionId: string): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const { data, error } = await session.supabase
    .from("completion")
    .delete()
    .eq("id", completionId)
    .eq("done_by_member_id", household.me.id)
    .select("id");
  if (error) throw new Error("Could not remove entry");
  if (!data || data.length === 0) throw new UserFacingError("Only the person who did this can remove it.");
}
