import "server-only";
import { getSession } from "./session";
import { UserFacingError, type Child, type Household, type Member } from "./types";

type MemberRow = { id: string; family_id: string; user_id: string | null; display_name: string };

/**
 * The signed-in user's family, members and children.
 * Returns "signed-out" or "no-family" instead of throwing so pages can redirect.
 */
export async function getHousehold(): Promise<Household | "signed-out" | "no-family"> {
  const session = await getSession();
  if (!session) return "signed-out";
  const { supabase, userId } = session;

  // Row-level security limits these reads to the user's own family.
  const { data: members, error } = await supabase
    .from("member")
    .select("id, family_id, user_id, display_name")
    .order("created_at");
  if (error) throw new Error("Could not load your family");
  const mine = (members as MemberRow[]).find((m) => m.user_id === userId);
  if (!mine) return "no-family";

  const [{ data: family, error: fErr }, { data: children, error: cErr }] = await Promise.all([
    supabase.from("family").select("id, time_zone").eq("id", mine.family_id).single(),
    supabase.from("child").select("id, name").eq("family_id", mine.family_id).order("created_at"),
  ]);
  if (fErr || cErr || !family) throw new Error("Could not load your family");

  const toMember = (m: MemberRow): Member => ({
    id: m.id,
    displayName: m.display_name,
    isMe: m.user_id === userId,
    isPlaceholder: m.user_id === null,
  });

  return {
    family: { id: family.id, timeZone: family.time_zone },
    me: toMember(mine),
    members: (members as MemberRow[]).filter((m) => m.family_id === mine.family_id).map(toMember),
    children: (children ?? []) as Child[],
  };
}

/** Like getHousehold, but throws when there is no family. For server actions. */
export async function requireHousehold(): Promise<Household> {
  const h = await getHousehold();
  if (h === "signed-out") throw new UserFacingError("Your session has ended. Sign in again to continue.");
  if (h === "no-family") throw new UserFacingError("Finish setting up your family first.");
  return h;
}

export type NewFamily = {
  timeZone: string;
  displayName: string;
  children: string[];
  otherParentName: string | null;
};

/** First-run setup: family, you, your children and an optional placeholder parent, in one step. */
export async function createFamily(input: NewFamily): Promise<void> {
  const session = await getSession();
  if (!session) throw new UserFacingError("Your session has ended. Sign in again to continue.");
  const { error } = await session.supabase.rpc("create_family", {
    p_time_zone: input.timeZone,
    p_display_name: input.displayName,
    p_children: input.children,
    p_other_parent_name: input.otherParentName,
  });
  if (error) {
    if (error.message.includes("already belong")) {
      throw new UserFacingError("Your account already has a family. Go to Today to continue.");
    }
    throw new Error("Could not create family");
  }
}

// ---------------------------------------------------------------- family settings

async function db() {
  const session = await getSession();
  if (!session) throw new UserFacingError("Your session has ended. Sign in again to continue.");
  return session.supabase;
}

export async function renameChild(household: Household, childId: string, name: string): Promise<void> {
  const { data, error } = await (await db())
    .from("child")
    .update({ name })
    .eq("id", childId)
    .eq("family_id", household.family.id)
    .select("id");
  if (error) throw new Error("Could not save name");
  if (!data?.length) throw new UserFacingError("That child was not found. Refresh the page and try again.");
}

export async function addChild(household: Household, name: string): Promise<void> {
  if (household.children.length >= 12) throw new UserFacingError("You can add up to 12 children.");
  const { error } = await (await db()).from("child").insert({ family_id: household.family.id, name });
  if (error) throw new Error("Could not add child");
}

/** Renames you, or a parent placeholder. */
export async function renameMember(household: Household, memberId: string, name: string): Promise<void> {
  const { data, error } = await (await db())
    .from("member")
    .update({ display_name: name })
    .eq("id", memberId)
    .eq("family_id", household.family.id)
    .select("id");
  if (error) throw new Error("Could not save name");
  if (!data?.length) throw new UserFacingError("That parent was not found. Refresh the page and try again.");
}

/** Adds the other parent's name so items can be assigned to them. This does not invite anyone. */
export async function addPlaceholderParent(household: Household, name: string): Promise<void> {
  if (household.members.length >= 4) throw new UserFacingError("You can add up to 4 parents.");
  const { error } = await (await db()).from("member").insert({ family_id: household.family.id, display_name: name });
  if (error) throw new Error("Could not add parent");
}
