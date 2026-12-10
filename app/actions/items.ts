"use server";

import { redirect } from "next/navigation";
import { requireHousehold } from "@/lib/data/household";
import { createItem } from "@/lib/data/items";
import { UserFacingError } from "@/lib/data/types";
import { parseItem } from "@/lib/validation";
import { attempt } from "./result";

export type NewItemState = { error: string | null };

export async function addItem(_prev: NewItemState, formData: FormData): Promise<NewItemState> {
  const result = await attempt(async () => {
    const household = await requireHousehold();
    const parsed = parseItem(
      {
        category: formData.get("category"),
        title: formData.get("title"),
        childIds: formData.getAll("child"),
        date: formData.get("date"),
        time: formData.get("time"),
        responsible: formData.get("responsible"),
        note: formData.get("note"),
      },
      {
        timeZone: household.family.timeZone,
        childIds: household.children.map((c) => c.id),
        memberIds: household.members.map((m) => m.id),
      },
    );
    if (!parsed.ok) throw new UserFacingError(parsed.error);
    await createItem(household, parsed.value);
  });
  if (!result.ok) return { error: result.error };
  redirect("/today?added=1");
}
