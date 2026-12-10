"use server";

import { redirect } from "next/navigation";
import { createFamily } from "@/lib/data/household";
import { parseSetup } from "@/lib/validation";
import { attempt } from "./result";

export type SetupState = { error: string | null };

export async function completeSetup(_prev: SetupState, formData: FormData): Promise<SetupState> {
  const parsed = parseSetup({
    timeZone: formData.get("timeZone"),
    displayName: formData.get("displayName"),
    children: formData.getAll("child"),
    otherParentName: formData.get("otherParentName"),
  });
  if (!parsed.ok) return { error: parsed.error };

  const result = await attempt(() => createFamily(parsed.value));
  if (!result.ok) return { error: result.error };
  redirect("/today");
}
