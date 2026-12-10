"use server";

import { refresh } from "next/cache";
import { addChild, addPlaceholderParent, renameChild, renameMember, requireHousehold } from "@/lib/data/household";
import { UserFacingError } from "@/lib/data/types";
import { parseName } from "@/lib/validation";
import { attempt } from "./result";

export type FamilyFormState = { error: string | null; saved: string | null };

/** One action for the family screen. The submit button's value says what to do. */
export async function updateFamily(_prev: FamilyFormState, formData: FormData): Promise<FamilyFormState> {
  const op = String(formData.get("op") ?? "");
  const result = await attempt(async () => {
    const household = await requireHousehold();
    const [kind, id] = op.split(":");
    const isChild = kind === "child" || kind === "add-child";
    const parsed = parseName(formData.get(id ? `name-${id}` : kind), isChild ? "child" : "parent");
    if (!parsed.ok) throw new UserFacingError(parsed.error);
    switch (kind) {
      case "child":
        await renameChild(household, id, parsed.value);
        return `Saved ${parsed.value}.`;
      case "member":
        await renameMember(household, id, parsed.value);
        return `Saved ${parsed.value}.`;
      case "add-child":
        await addChild(household, parsed.value);
        return `Added ${parsed.value}.`;
      case "add-parent":
        await addPlaceholderParent(household, parsed.value);
        return `Added ${parsed.value}. You can now assign items to them.`;
      default:
        throw new UserFacingError("Something went wrong. Refresh the page and try again.");
    }
  });
  refresh();
  return result.ok ? { error: null, saved: result.value } : { error: result.error, saved: null };
}
