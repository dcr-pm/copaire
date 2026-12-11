"use server";

import { refresh } from "next/cache";
import { markItemDone, quickAdd, undoCompletion, type Recorded } from "@/lib/data/completions";
import { requireHousehold } from "@/lib/data/household";
import { UserFacingError } from "@/lib/data/types";
import { parseQuickAdd } from "@/lib/validation";
import { attempt, type ActionResult } from "./result";

export async function markDoneAction(itemId: string): Promise<ActionResult<Recorded>> {
  const result = await attempt(async () => markItemDone(await requireHousehold(), itemId));
  refresh();
  return result;
}

export async function quickAddAction(input: {
  category: string;
  childIds: string[];
  note: string;
}): Promise<ActionResult<Recorded>> {
  const result = await attempt(async () => {
    const household = await requireHousehold();
    const parsed = parseQuickAdd(input, { childIds: household.children.map((c) => c.id) });
    if (!parsed.ok) throw new UserFacingError(parsed.error);
    return quickAdd(household, parsed.value);
  });
  refresh();
  return result;
}

export async function undoAction(completionId: string): Promise<ActionResult> {
  const result = await attempt(async () => {
    await undoCompletion(await requireHousehold(), completionId);
    return undefined;
  });
  refresh();
  return result;
}
