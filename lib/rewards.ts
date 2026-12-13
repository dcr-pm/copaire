/**
 * Rewards: each parent's own treats, bought with flowers from their own jar. One flower for
 * every entry they log. Pure functions, no dependencies. The real prices live in the
 * database (private.reward_cost); these must match them.
 */

export const TIERS = [
  { key: "small", label: "Small treats", cost: 10, hint: "A quick lift after a busy few days." },
  { key: "medium", label: "Bigger treats", cost: 30, hint: "Worth a solid week or two of care." },
  { key: "big", label: "Big days", cost: 75, hint: "Something to look forward to." },
] as const;

export type Tier = (typeof TIERS)[number]["key"];
export type ClaimTier = Tier | "anything";

/** The top prize. Not set in advance: whoever reaches it names it when they claim it. */
export const TOP_PRIZE = {
  key: "anything" as const,
  label: "Anything you like",
  cost: 250,
  hint: "The biggest goal. Reach it and choose anything you want.",
};

export function isTier(value: unknown): value is Tier {
  return TIERS.some((t) => t.key === value);
}

export function tierCost(tier: ClaimTier): number {
  return tier === "anything" ? TOP_PRIZE.cost : TIERS.find((t) => t.key === tier)!.cost;
}

export function tierLabel(tier: ClaimTier): string {
  return tier === "anything" ? TOP_PRIZE.label : TIERS.find((t) => t.key === tier)!.label;
}

/** How far the jar is towards a cost, from 0 to 1. */
export function progressTo(balance: number, cost: number): number {
  if (cost <= 0) return 1;
  return Math.max(0, Math.min(1, balance / cost));
}

/** The cheapest tier still out of reach, or null when even the top prize is affordable. */
export function nextTarget(balance: number): { tier: ClaimTier; cost: number; need: number } | null {
  const ladder: { tier: ClaimTier; cost: number }[] = [
    ...TIERS.map((t) => ({ tier: t.key as ClaimTier, cost: t.cost })),
    { tier: TOP_PRIZE.key, cost: TOP_PRIZE.cost },
  ];
  const next = ladder.find((x) => balance < x.cost);
  return next ? { ...next, need: next.cost - balance } : null;
}

/** One short line for the jar, kind whatever the number. */
export function jarLine(balance: number): string {
  const next = nextTarget(balance);
  if (!next) return "You can claim anything you like. You've earned it.";
  if (balance <= 0) return "Every entry you log adds a flower to your jar.";
  return `${next.need} more ${next.need === 1 ? "flower" : "flowers"} to ${
    next.tier === "anything" ? "the top prize" : `a ${tierLabel(next.tier).toLowerCase().replace(/s$/, "")}`
  }.`;
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function clean(raw: unknown): string {
  return typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
}

export function parseRewardTitle(raw: unknown): Parsed<string> {
  const title = clean(raw);
  if (!title) return { ok: false, error: "Name the reward." };
  if (title.length > 60) return { ok: false, error: "Use 60 characters or fewer." };
  return { ok: true, value: title };
}

export function parseReward(raw: { title: unknown; tier: unknown }): Parsed<{ title: string; tier: Tier }> {
  const title = parseRewardTitle(raw.title);
  if (!title.ok) return title;
  if (!isTier(raw.tier)) return { ok: false, error: "Choose how big the reward is." };
  return { ok: true, value: { title: title.value, tier: raw.tier } };
}

/** Most rewards one parent can keep. Matches the database limit. */
export const REWARD_LIMIT = 30;

/** A gift offered with a thank-you, like "I'll take the morning so you can sleep in". Optional. */
export function parseGift(raw: unknown): Parsed<string | null> {
  const gift = clean(raw);
  if (!gift) return { ok: true, value: null };
  if (gift.length > 120) return { ok: false, error: "Keep the gift to 120 characters." };
  return { ok: true, value: gift };
}
