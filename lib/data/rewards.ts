import "server-only";
import { tierCost, type ClaimTier, type Tier } from "@/lib/rewards";
import { getSession } from "./session";
import { UserFacingError, type Household } from "./types";

export type Reward = { id: string; title: string; tier: Tier };
export type Thanks = { from: string; gift: string | null; at: Date };
export type Claim = { id: string; title: string; tier: ClaimTier; cost: number; claimedAt: Date; thanks: Thanks[] };

export type RewardsView = {
  /** Flowers in the signed-in parent's own jar. Never shown to anyone else. */
  balance: number;
  /** Every flower they have ever earned, spent or not. */
  earned: number;
  rewards: Reward[];
  claims: Claim[];
};

async function session() {
  const s = await getSession();
  if (!s) throw new UserFacingError("Your session has ended. Sign in again to continue.");
  return s;
}

/** The signed-in parent's jar only. Row-level security hides other parents' claims. */
async function jar(household: Household): Promise<{ earned: number; spent: number; claims: Claim[] }> {
  const { supabase } = await session();
  const [done, claims] = await Promise.all([
    supabase
      .from("completion")
      .select("id", { count: "exact", head: true })
      .eq("family_id", household.family.id)
      .eq("done_by_member_id", household.me.id),
    supabase
      .from("reward_claim")
      .select("id, title, tier, cost, claimed_at, claim_thanks(from_member_id, gift, created_at)")
      .order("claimed_at", { ascending: false }),
  ]);
  if (done.error || claims.error) throw new Error("Could not load rewards");
  const nameOf = new Map(household.members.map((m) => [m.id, m.displayName]));
  type Row = {
    id: string;
    title: string;
    tier: ClaimTier;
    cost: number;
    claimed_at: string;
    claim_thanks: { from_member_id: string; gift: string | null; created_at: string }[] | null;
  };
  const list = (claims.data as unknown as Row[]).map((c) => ({
    id: c.id,
    title: c.title,
    tier: c.tier,
    cost: c.cost,
    claimedAt: new Date(c.claimed_at),
    thanks: (c.claim_thanks ?? []).map((t) => ({
      from: nameOf.get(t.from_member_id) ?? "The other parent",
      gift: t.gift,
      at: new Date(t.created_at),
    })),
  }));
  return { earned: done.count ?? 0, spent: list.reduce((n, c) => n + c.cost, 0), claims: list };
}

/** A small summary for Today: flowers in the jar. */
export async function getJarBalance(household: Household): Promise<number> {
  const j = await jar(household);
  return Math.max(0, j.earned - j.spent);
}

export async function getRewards(household: Household): Promise<RewardsView> {
  const { supabase } = await session();
  // Adds the starter ideas the first time only. Does nothing after that.
  const seeded = await supabase.rpc("seed_my_rewards");
  if (seeded.error) throw new Error("Could not load rewards");
  const [list, j] = await Promise.all([
    supabase.from("reward").select("id, title, tier").order("created_at").order("title"),
    jar(household),
  ]);
  if (list.error) throw new Error("Could not load rewards");
  const order: Record<Tier, number> = { small: 0, medium: 1, big: 2 };
  const rewards = (list.data as Reward[]).slice().sort((a, b) => order[a.tier] - order[b.tier]);
  return { balance: Math.max(0, j.earned - j.spent), earned: j.earned, rewards, claims: j.claims };
}

export async function addReward(household: Household, title: string, tier: Tier): Promise<void> {
  const { supabase } = await session();
  const { error } = await supabase.from("reward").insert({ family_id: household.family.id, title, tier });
  if (error) {
    if (error.message.includes("Too many rewards")) throw new UserFacingError("You have 30 rewards. Remove one to add another.");
    throw new Error("Could not add the reward");
  }
}

export async function updateReward(id: string, title: string, tier: Tier): Promise<void> {
  const { supabase } = await session();
  const { data, error } = await supabase.from("reward").update({ title, tier }).eq("id", id).select("id");
  if (error) throw new Error("Could not save the reward");
  if (!data?.length) throw new UserFacingError("That reward is no longer there. Refresh the page.");
}

export async function removeReward(id: string): Promise<void> {
  const { supabase } = await session();
  const { error } = await supabase.from("reward").delete().eq("id", id);
  if (error) throw new Error("Could not remove the reward");
}

const SHORT = "Not quite enough flowers yet. Keep logging and it will fill up.";

/** Claims one of the parent's own rewards. The database sets the price and checks the jar. */
export async function claimReward(household: Household, rewardId: string): Promise<Claim> {
  const { supabase } = await session();
  const { data: reward, error: rErr } = await supabase.from("reward").select("title, tier").eq("id", rewardId).maybeSingle();
  if (rErr) throw new Error("Could not claim the reward");
  if (!reward) throw new UserFacingError("That reward is no longer there. Refresh the page.");
  return insertClaim(household, reward.title as string, reward.tier as Tier);
}

/** Claims the top prize. Its name is chosen now, by the parent who earned it. */
export async function claimTopPrize(household: Household, title: string): Promise<Claim> {
  return insertClaim(household, title, "anything");
}

async function insertClaim(household: Household, title: string, tier: ClaimTier): Promise<Claim> {
  const { supabase } = await session();
  const { data, error } = await supabase
    .from("reward_claim")
    .insert({ family_id: household.family.id, title, tier })
    .select("id, title, tier, cost, claimed_at")
    .single();
  if (error) {
    if (error.message.includes("Not enough flowers")) throw new UserFacingError(SHORT);
    throw new Error("Could not claim the reward");
  }
  return {
    id: data.id,
    title: data.title,
    tier: data.tier,
    cost: data.cost ?? tierCost(tier),
    claimedAt: new Date(data.claimed_at),
    thanks: [],
  };
}

/** Puts the flowers back, for a claim made by mistake. */
export async function undoClaim(id: string): Promise<void> {
  const { supabase } = await session();
  const { error } = await supabase.from("reward_claim").delete().eq("id", id);
  if (error) throw new Error("Could not undo the claim");
}

// ---------------------------------------------------------------- thank-yous between parents

/** A treat the other parent claimed, waiting for a thank-you. One at a time, never totals. */
export type TreatToThank = { claimId: string; earnedBy: string; title: string };

/** What Today shows about thank-yous: one to give, and the newest one received. */
export type ThanksPulse = {
  toGive: TreatToThank | null;
  received: { from: string; title: string; gift: string | null } | null;
};

export async function getThanksPulse(household: Household): Promise<ThanksPulse> {
  const { supabase } = await session();
  const since = new Date(Date.now() - 3 * 86_400_000).toISOString();
  const [give, got] = await Promise.all([
    supabase.rpc("treats_to_thank", { fid: household.family.id }),
    supabase
      .from("claim_thanks")
      .select("from_member_id, gift, created_at, reward_claim!inner(title, member_id)")
      .eq("reward_claim.member_id", household.me.id)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);
  if (give.error || got.error) throw new Error("Could not load thank-yous");
  const next = (give.data as { claim_id: string; earned_by: string; title: string; thanked_at: string | null }[]).find(
    (t) => t.thanked_at === null,
  );
  const r = (got.data as unknown as { from_member_id: string; gift: string | null; reward_claim: { title: string } }[])[0];
  return {
    toGive: next ? { claimId: next.claim_id, earnedBy: next.earned_by, title: next.title } : null,
    received: r
      ? {
          from: household.members.find((m) => m.id === r.from_member_id)?.displayName ?? "The other parent",
          title: r.reward_claim.title,
          gift: r.gift,
        }
      : null,
  };
}

export async function sayThanks(household: Household, claimId: string, gift: string | null): Promise<void> {
  const { supabase } = await session();
  const { error } = await supabase.from("claim_thanks").insert({ family_id: household.family.id, claim_id: claimId, gift });
  if (error) {
    if (error.code === "23505") throw new UserFacingError("You already thanked them for this one.");
    throw new Error("Could not send the thanks");
  }
}
