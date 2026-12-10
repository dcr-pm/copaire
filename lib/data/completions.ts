import "server-only";
import type { CategoryKey } from "@/lib/categories";
import { getSession } from "./session";
import { UserFacingError, type Household } from "./types";

/** How long after marking done the server still accepts an undo. A little longer than the button shows. */
export const UNDO_GRACE_SECONDS = 30;

/** Records that the signed-in parent did a planned item. The server sets the time. */
export async function markItemDone(household: Household, itemId: string): Promise<string> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const { supabase } = session;

  const { data: item, error: itemErr } = await supabase
    .from("item")
    .select("id, category, child_ids, starts_at")
    .eq("id", itemId)
    .eq("family_id", household.family.id)
    .maybeSingle();
  if (itemErr) throw new Error("Could not load item");
  if (!item) throw new UserFacingError("That item no longer exists. Refresh the page to see the latest.");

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
    .select("id")
    .single();
  if (error) {
    // Unique index on item_id: someone already marked it done.
    if (error.code === "23505") throw new UserFacingError("This was already marked done.");
    throw new Error("Could not mark done");
  }
  return data.id;
}

/** Logs something unplanned that the signed-in parent just did. */
export async function quickAdd(
  household: Household,
  input: { category: CategoryKey; childIds: string[]; note: string | null },
): Promise<string> {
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
  return data.id;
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
