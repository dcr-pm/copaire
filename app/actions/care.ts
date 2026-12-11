"use server";

import { refresh } from "next/cache";
import { discardCare, startCare, stopCare } from "@/lib/data/care";
import { requireHousehold } from "@/lib/data/household";
import { UserFacingError } from "@/lib/data/types";
import { attempt, type ActionResult } from "./result";

export async function startCareAction(childIds: string[]): Promise<ActionResult> {
  const result = await attempt(async () => {
    const household = await requireHousehold();
    const ids = childIds.filter((id) => household.children.some((c) => c.id === id));
    if (ids.length === 0) throw new UserFacingError("Choose which child you're with.");
    await startCare(household, ids);
    return undefined;
  });
  refresh();
  return result;
}

export async function stopCareAction(id: string): Promise<ActionResult> {
  const result = await attempt(async () => {
    await stopCare(await requireHousehold(), id);
    return undefined;
  });
  refresh();
  return result;
}

export async function discardCareAction(id: string): Promise<ActionResult> {
  const result = await attempt(async () => {
    await discardCare(await requireHousehold(), id);
    return undefined;
  });
  refresh();
  return result;
}
