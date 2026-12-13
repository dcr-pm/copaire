import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { connection } from "next/server";
import { isCategory, type CategoryKey } from "@/lib/categories";
import { buildPlan, type PlanInput, type PlanKind } from "@/lib/planners";
import { zonedToUtc } from "@/lib/time";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "./session";
import { UserFacingError, type Household } from "./types";

export type PlanSummary = {
  id: string;
  kind: PlanKind;
  title: string;
  startsOn: string;
  endsOn: string;
  items: number;
  /** The latest answer from the other parent, if any. */
  response: "looks_good" | "change" | null;
};

export type PlanItem = {
  id: string;
  title: string | null;
  category: CategoryKey;
  startsAt: Date;
  who: string | null;
};

export type PlanLink = {
  id: string;
  createdAt: Date;
  expiresAt: Date;
  allowJoin: boolean;
  forName: string | null;
  response: "looks_good" | "change" | null;
  responseNote: string | null;
  respondedAt: Date | null;
  joined: boolean;
  open: boolean;
};

export type PlanDetail = PlanSummary & { list: PlanItem[]; links: PlanLink[] };

async function db() {
  const s = await getSession();
  if (!s) throw new UserFacingError("Your session has ended. Sign in again to continue.");
  return s.supabase;
}

export async function listPlans(household: Household): Promise<PlanSummary[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("plan")
    .select("id, kind, title, starts_on, ends_on, item(count), plan_link(response, responded_at)")
    .eq("family_id", household.family.id)
    .order("starts_on", { ascending: false })
    .limit(100);
  if (error) throw new Error("Could not load plans");
  type Row = {
    id: string;
    kind: PlanKind;
    title: string;
    starts_on: string;
    ends_on: string;
    item: { count: number }[];
    plan_link: { response: PlanSummary["response"]; responded_at: string | null }[];
  };
  return (data as unknown as Row[]).map((r) => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    startsOn: r.starts_on,
    endsOn: r.ends_on,
    items: r.item[0]?.count ?? 0,
    response:
      r.plan_link
        .filter((l) => l.responded_at)
        .sort((a, b) => (b.responded_at ?? "").localeCompare(a.responded_at ?? ""))[0]?.response ?? null,
  }));
}

/**
 * Creates the plan and its items. `a` has the children first; `b` is the other parent,
 * or null for a parent planning alone.
 */
export async function createPlan(
  household: Household,
  input: PlanInput,
  a: string,
  b: string | null,
  childIds: string[],
): Promise<string> {
  const supabase = await db();
  const plan = buildPlan(input);
  const { data, error } = await supabase
    .from("plan")
    .insert({ family_id: household.family.id, kind: input.kind, title: plan.title, starts_on: plan.startsOn, ends_on: plan.endsOn })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.message.includes("Too many plans")) throw new UserFacingError("You have 100 plans. Delete an old one first.");
    throw new Error("Could not save the plan");
  }
  const tz = household.family.timeZone;
  const rows = plan.items.map((i) => ({
    family_id: household.family.id,
    plan_id: data.id,
    category: i.category,
    title: i.title.slice(0, 80),
    child_ids: childIds,
    starts_at: zonedToUtc(i.date, i.time, tz).toISOString(),
    responsible_member_id: i.who === "a" ? a : i.who === "b" ? b : null,
    created_by: household.me.id,
  }));
  const { error: itemErr } = await supabase.from("item").insert(rows);
  if (itemErr) {
    await supabase.from("plan").delete().eq("id", data.id);
    throw new Error("Could not save the plan");
  }
  return data.id;
}

export async function getPlan(household: Household, id: string): Promise<PlanDetail | null> {
  const supabase = await db();
  const [plan, items, links] = await Promise.all([
    supabase.from("plan").select("id, kind, title, starts_on, ends_on").eq("id", id).maybeSingle(),
    supabase.from("item").select("id, title, category, starts_at, responsible_member_id").eq("plan_id", id).order("starts_at"),
    supabase
      .from("plan_link")
      .select("id, created_at, expires_at, allow_join, for_member_id, response, response_note, responded_at, joined_by, revoked_at")
      .eq("plan_id", id)
      .order("created_at", { ascending: false }),
  ]);
  if (plan.error || items.error || links.error) throw new Error("Could not load the plan");
  if (!plan.data) return null;
  const nameOf = new Map(household.members.map((m) => [m.id, m.isMe ? "You" : m.displayName]));
  const now = Date.now();
  type LinkRow = {
    id: string;
    created_at: string;
    expires_at: string;
    allow_join: boolean;
    for_member_id: string | null;
    response: PlanLink["response"];
    response_note: string | null;
    responded_at: string | null;
    joined_by: string | null;
    revoked_at: string | null;
  };
  const linkList = (links.data as LinkRow[]).map((l) => ({
    id: l.id,
    createdAt: new Date(l.created_at),
    expiresAt: new Date(l.expires_at),
    allowJoin: l.allow_join,
    forName: l.for_member_id ? (nameOf.get(l.for_member_id) ?? null) : null,
    response: l.response,
    responseNote: l.response_note,
    respondedAt: l.responded_at ? new Date(l.responded_at) : null,
    joined: l.joined_by !== null,
    open: l.revoked_at === null && new Date(l.expires_at).getTime() > now,
  }));
  const p = plan.data as { id: string; kind: PlanKind; title: string; starts_on: string; ends_on: string };
  const list = (items.data as { id: string; title: string | null; category: string; starts_at: string; responsible_member_id: string | null }[]).map(
    (i) => ({
      id: i.id,
      title: i.title,
      category: isCategory(i.category) ? i.category : "other",
      startsAt: new Date(i.starts_at),
      who: i.responsible_member_id ? (nameOf.get(i.responsible_member_id) ?? null) : null,
    }),
  );
  return {
    id: p.id,
    kind: p.kind,
    title: p.title,
    startsOn: p.starts_on,
    endsOn: p.ends_on,
    items: list.length,
    response: linkList.find((l) => l.respondedAt)?.response ?? null,
    list,
    links: linkList,
  };
}

/** Deletes the plan and every item it made. */
export async function deletePlan(id: string): Promise<void> {
  const supabase = await db();
  const { error } = await supabase.from("plan").delete().eq("id", id);
  if (error) throw new Error("Could not delete the plan");
}

/** A new link to one plan. Only the hash is stored; the token is shown once. */
export async function createPlanLink(
  household: Household,
  planId: string,
  allowJoin: boolean,
  forMemberId: string | null,
): Promise<string> {
  const supabase = await db();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
  const { error } = await supabase.from("plan_link").insert({
    family_id: household.family.id,
    plan_id: planId,
    token_hash: tokenHash,
    allow_join: allowJoin,
    for_member_id: allowJoin ? forMemberId : null,
  });
  if (error) {
    if (error.message.includes("Too many open links")) {
      throw new UserFacingError("This plan has 5 open links. Switch one off to make another.");
    }
    if (error.message.includes("without an account")) throw new UserFacingError("That parent already has an account.");
    throw new Error("Could not make the link");
  }
  return token;
}

export async function revokePlanLink(id: string): Promise<void> {
  const supabase = await db();
  const { error } = await supabase.from("plan_link").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error("Could not switch the link off");
}

// ---------------------------------------------------------------- for the other parent, no account needed

export type SharedPlan = {
  title: string;
  kind: PlanKind;
  startsOn: string;
  endsOn: string;
  timeZone: string;
  sender: string;
  forName: string | null;
  allowJoin: boolean;
  joined: boolean;
  response: "looks_good" | "change" | null;
  responseNote: string | null;
  expiresAt: Date;
  items: { title: string | null; category: CategoryKey; startsAt: Date; who: string | null; children: string[] }[];
};

export function isPlanToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{40,60}$/.test(token);
}

async function publicClient() {
  await connection();
  return createClient();
}

/** The one plan a link opens, or null when the link is wrong, expired or switched off. */
export async function viewSharedPlan(token: string): Promise<SharedPlan | null> {
  if (!isPlanToken(token)) return null;
  const { data, error } = await (await publicClient()).rpc("plan_link_view", { p_token: token });
  if (error) throw new Error("Could not open the plan");
  if (!data) return null;
  const v = data as {
    title: string;
    kind: PlanKind;
    starts_on: string;
    ends_on: string;
    time_zone: string;
    sender: string | null;
    for_name: string | null;
    allow_join: boolean;
    joined: boolean;
    response: SharedPlan["response"];
    response_note: string | null;
    expires_at: string;
    items: { title: string | null; category: string; starts_at: string; who: string | null; children: string[] }[];
  };
  return {
    title: v.title,
    kind: v.kind,
    startsOn: v.starts_on,
    endsOn: v.ends_on,
    timeZone: v.time_zone,
    sender: v.sender ?? "A parent",
    forName: v.for_name,
    allowJoin: v.allow_join,
    joined: v.joined,
    response: v.response,
    responseNote: v.response_note,
    expiresAt: new Date(v.expires_at),
    items: v.items.map((i) => ({
      title: i.title,
      category: isCategory(i.category) ? i.category : "other",
      startsAt: new Date(i.starts_at),
      who: i.who,
      children: i.children,
    })),
  };
}

export async function respondToPlan(token: string, response: "looks_good" | "change", note: string | null): Promise<void> {
  if (!isPlanToken(token)) throw new UserFacingError("This link has expired or was switched off. Ask for a new one.");
  const { error } = await (await publicClient()).rpc("plan_link_respond", { p_token: token, p_response: response, p_note: note });
  if (!error) return;
  if (error.message.includes("not valid")) throw new UserFacingError("This link has expired or was switched off. Ask for a new one.");
  throw new Error("Could not send your answer");
}

export async function joinFamilyByPlan(token: string, name: string): Promise<void> {
  const { error } = await (await publicClient()).rpc("join_family_by_plan", { p_token: token, p_display_name: name });
  if (!error) return;
  const m = error.message;
  if (m.includes("already belong")) {
    throw new UserFacingError("This account already has its own family in Copaire. For now an account can be in one family.");
  }
  if (m.includes("family circle")) throw new UserFacingError("This account is in a family circle, so it can't join as a parent.");
  if (m.includes("not valid")) throw new UserFacingError("This link can't be used to join any more. Ask for a new one.");
  if (m.includes("full")) throw new UserFacingError("This family already has four parents.");
  throw new Error("Could not join the family");
}
