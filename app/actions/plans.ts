"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireHousehold } from "@/lib/data/household";
import { createPlan, createPlanLink, deletePlan, joinFamilyByPlan, respondToPlan, revokePlanLink } from "@/lib/data/plans";
import { UserFacingError } from "@/lib/data/types";
import { forgetJoin, rememberJoin } from "@/lib/join-cookie";
import { parsePlanInput } from "@/lib/planners";
import { parseCircleName } from "@/lib/circle";
import { attempt } from "./result";

export type PlanFormState = { error: string | null };

export async function createPlanAction(_prev: PlanFormState, formData: FormData): Promise<PlanFormState> {
  const result = await attempt(async () => {
    const household = await requireHousehold();
    const a = household.members.find((m) => m.id === formData.get("first")) ?? household.me;
    const b = household.members.find((m) => m.id !== a.id) ?? null;
    const raw = Object.fromEntries(formData.entries());
    const parsed = parsePlanInput(raw, {
      aName: a.displayName,
      bName: b?.displayName ?? "the other parent",
    });
    if (!parsed.ok) throw new UserFacingError(parsed.error);
    const picked = formData.getAll("child").map(String);
    const childIds = household.children.filter((c) => picked.includes(c.id)).map((c) => c.id);
    if (childIds.length === 0) throw new UserFacingError("Choose at least one child.");
    return createPlan(household, parsed.value, a.id, b?.id ?? null, childIds);
  });
  if (!result.ok) return { error: result.error };
  redirect(`/plans/${result.value}?made=1`);
}

export type PlanPageState = { error: string | null; saved: string | null; link: string | null; key: number };

/** Actions on one plan's page. The submit button's value says what to do. */
export async function planAction(_prev: PlanPageState, formData: FormData): Promise<PlanPageState> {
  const [op, id] = String(formData.get("op") ?? "").split(":");
  const planId = String(formData.get("plan") ?? "");
  if (op === "delete") {
    const r = await attempt(() => deletePlan(planId));
    if (!r.ok) return { error: r.error, saved: null, link: null, key: Date.now() };
    redirect("/plans?deleted=1");
  }
  const result = await attempt(async (): Promise<{ saved: string; link?: string }> => {
    const household = await requireHousehold();
    switch (op) {
      case "link": {
        const allowJoin = formData.get("allowJoin") === "on";
        const placeholder = household.members.find((m) => m.isPlaceholder) ?? null;
        const token = await createPlanLink(household, planId, allowJoin, placeholder?.id ?? null);
        const h = await headers();
        const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
        return { saved: "Link ready. It works for 30 days and opens this plan only.", link: `${origin}/plan/${token}` };
      }
      case "revoke":
        await revokePlanLink(id);
        return { saved: "Link switched off. It no longer opens the plan." };
      default:
        throw new UserFacingError("Something went wrong. Refresh the page and try again.");
    }
  });
  refresh();
  return result.ok
    ? { error: null, saved: result.value.saved, link: result.value.link ?? null, key: Date.now() }
    : { error: result.error, saved: null, link: null, key: Date.now() };
}

// ---------------------------------------------------------------- for the other parent

export type RespondState = { error: string | null; saved: string | null };

export async function respondToPlanAction(_prev: RespondState, formData: FormData): Promise<RespondState> {
  const response = formData.get("response") === "change" ? "change" : "looks_good";
  const note = String(formData.get("note") ?? "").replace(/\s+/g, " ").trim().slice(0, 300) || null;
  const result = await attempt(async () => {
    if (response === "change" && !note) throw new UserFacingError("Say what you'd like to change, so they know.");
    await respondToPlan(String(formData.get("token") ?? ""), response, note);
  });
  if (!result.ok) return { error: result.error, saved: null };
  refresh();
  return {
    error: null,
    saved: response === "looks_good" ? "Thanks. They'll see that it works for you." : "Sent. They'll see your note on the plan.",
  };
}

/** Signed out on a plan link: remember it, then sign in. */
export async function startPlanJoinAction(formData: FormData): Promise<void> {
  await rememberJoin(String(formData.get("token") ?? ""), "plan");
  redirect("/sign-in");
}

export type PlanJoinState = { error: string | null };

export async function joinByPlanAction(_prev: PlanJoinState, formData: FormData): Promise<PlanJoinState> {
  const result = await attempt(async () => {
    const name = parseCircleName(formData.get("name"));
    if (!name.ok) throw new UserFacingError(name.error);
    await joinFamilyByPlan(String(formData.get("token") ?? ""), name.value);
  });
  if (!result.ok) return { error: result.error };
  await forgetJoin();
  redirect("/today?joined=1");
}
