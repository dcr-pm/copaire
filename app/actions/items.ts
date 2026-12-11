"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { markItemDone } from "@/lib/data/completions";
import { requireHousehold } from "@/lib/data/household";
import { createItem, removeOccurrence, setSkipped, updateOccurrence } from "@/lib/data/items";
import type { Household } from "@/lib/data/types";
import { UserFacingError } from "@/lib/data/types";
import { parseItem, parseScope } from "@/lib/validation";
import { attempt, type ActionResult } from "./result";

export type ItemFormState = { error: string | null };

/** Only our own pages, so a crafted link can't send people elsewhere after saving. */
function safeReturn(raw: FormDataEntryValue | null, fallback: string): string {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v : fallback;
}

function withFlag(path: string, flag: string): string {
  return `${path}${path.includes("?") ? "&" : "?"}${flag}=1`;
}

function readItem(formData: FormData, household: Household) {
  const parsed = parseItem(
    {
      category: formData.get("category"),
      title: formData.get("title"),
      childIds: formData.getAll("child"),
      date: formData.get("date"),
      time: formData.get("time"),
      responsible: formData.get("responsible"),
      note: formData.get("note"),
      repeatDays: formData.get("repeat") === "weekly" ? formData.getAll("day") : [],
      repeatUntil: formData.get("until"),
    },
    {
      timeZone: household.family.timeZone,
      childIds: household.children.map((c) => c.id),
      memberIds: household.members.map((m) => m.id),
    },
  );
  if (!parsed.ok) throw new UserFacingError(parsed.error);
  if (formData.get("repeat") === "weekly" && !parsed.value.rule) {
    throw new UserFacingError("Choose at least one day for it to repeat on.");
  }
  return parsed.value;
}

export async function addItem(_prev: ItemFormState, formData: FormData): Promise<ItemFormState> {
  const back = safeReturn(formData.get("returnTo"), "/today");
  const result = await attempt(async () => {
    const household = await requireHousehold();
    await createItem(household, readItem(formData, household));
  });
  if (!result.ok) return { error: result.error };
  redirect(withFlag(back, "added"));
}

export async function saveItem(_prev: ItemFormState, formData: FormData): Promise<ItemFormState> {
  const key = String(formData.get("key") ?? "");
  const back = safeReturn(formData.get("returnTo"), "/calendar");
  const result = await attempt(async () => {
    const household = await requireHousehold();
    await updateOccurrence(household, key, readItem(formData, household), parseScope(formData.get("scope")));
  });
  if (!result.ok) return { error: result.error };
  redirect(withFlag(back, "saved"));
}

export async function markOccurrenceDone(key: string): Promise<ActionResult<string>> {
  const result = await attempt(async () => (await markItemDone(await requireHousehold(), key)).id);
  refresh();
  return result;
}

export async function skipOccurrence(key: string, skipped: boolean): Promise<ActionResult> {
  const result = await attempt(async () => {
    await setSkipped(await requireHousehold(), key, skipped);
    return undefined;
  });
  refresh();
  return result;
}

export async function removeItem(key: string, scope: string, returnTo: string): Promise<ActionResult> {
  const result = await attempt(async () => {
    await removeOccurrence(await requireHousehold(), key, parseScope(scope));
    return undefined;
  });
  if (!result.ok) return result;
  redirect(withFlag(safeReturn(returnTo, "/calendar"), "removed"));
}
