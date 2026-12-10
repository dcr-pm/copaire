import "server-only";
import type { CategoryKey } from "@/lib/categories";
import { getSession } from "./session";
import type { Household } from "./types";

export type NewItem = {
  category: CategoryKey;
  title: string | null;
  childIds: string[];
  startsAt: Date;
  responsibleMemberId: string | null;
  note: string | null;
};

/** Adds a one-off item. Recurring items arrive in milestone 2. */
export async function createItem(household: Household, input: NewItem): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Signed out");
  const { error } = await session.supabase.from("item").insert({
    family_id: household.family.id,
    category: input.category,
    title: input.title,
    child_ids: input.childIds,
    starts_at: input.startsAt.toISOString(),
    responsible_member_id: input.responsibleMemberId,
    note: input.note,
    created_by: household.me.id,
  });
  if (error) throw new Error("Could not save item");
}
