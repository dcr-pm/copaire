"use server";

import { redirect } from "next/navigation";
import { editCompletion, removeCompletion } from "@/lib/data/completions";
import { requireHousehold } from "@/lib/data/household";
import { UserFacingError } from "@/lib/data/types";
import { parseQuickAdd } from "@/lib/validation";
import { attempt, type ActionResult } from "./result";

export type EntryFormState = { error: string | null };

function back(raw: FormDataEntryValue | string | null): string {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/log") && !v.startsWith("//") ? v : "/log";
}

export async function saveEntry(_prev: EntryFormState, formData: FormData): Promise<EntryFormState> {
  const id = String(formData.get("id") ?? "");
  const result = await attempt(async () => {
    const household = await requireHousehold();
    const parsed = parseQuickAdd(
      { category: formData.get("category"), childIds: formData.getAll("child"), note: formData.get("note") },
      { childIds: household.children.map((c) => c.id) },
    );
    if (!parsed.ok) throw new UserFacingError(parsed.error);
    await editCompletion(household, id, parsed.value);
  });
  if (!result.ok) return { error: result.error };
  const to = back(formData.get("returnTo"));
  redirect(`${to}${to.includes("?") ? "&" : "?"}saved=1`);
}

export async function removeEntry(id: string, returnTo: string): Promise<ActionResult> {
  const result = await attempt(async () => removeCompletion(await requireHousehold(), id));
  if (!result.ok) return result;
  const to = back(returnTo);
  redirect(`${to}${to.includes("?") ? "&" : "?"}removed=1`);
}
