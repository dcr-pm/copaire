"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { addExpense, recordSettlement, removeExpense, removeSettlement, updateExpense } from "@/lib/data/expenses";
import { requireHousehold } from "@/lib/data/household";
import { UserFacingError } from "@/lib/data/types";
import { parseExpense, parseSettlement } from "@/lib/validation";
import { attempt, type ActionResult } from "./result";

export type MoneyFormState = { error: string | null };

export async function saveExpenseAction(_prev: MoneyFormState, formData: FormData): Promise<MoneyFormState> {
  const id = String(formData.get("id") ?? "");
  const result = await attempt(async () => {
    const household = await requireHousehold();
    const parsed = parseExpense(
      {
        amount: formData.get("amount"),
        category: formData.get("category"),
        childIds: formData.getAll("child"),
        paidBy: formData.get("paidBy"),
        spentOn: formData.get("spentOn"),
        description: formData.get("description"),
      },
      { childIds: household.children.map((c) => c.id), memberIds: household.members.map((m) => m.id) },
    );
    if (!parsed.ok) throw new UserFacingError(parsed.error);
    if (id) await updateExpense(household, id, parsed.value);
    else await addExpense(household, parsed.value);
  });
  if (!result.ok) return { error: result.error };
  redirect(id ? "/money?saved=1" : "/money?added=1");
}

export async function removeExpenseAction(id: string): Promise<ActionResult> {
  const result = await attempt(async () => {
    await removeExpense(await requireHousehold(), id);
    return undefined;
  });
  if (!result.ok) return result;
  redirect("/money?removed=1");
}

export async function recordSettlementAction(_prev: MoneyFormState, formData: FormData): Promise<MoneyFormState> {
  const result = await attempt(async () => {
    const household = await requireHousehold();
    const other = household.members.find((m) => !m.isMe);
    if (!other) throw new UserFacingError("Add the other parent in Family first.");
    const parsed = parseSettlement({
      amount: formData.get("amount"),
      direction: formData.get("direction"),
      settledOn: formData.get("settledOn"),
    });
    if (!parsed.ok) throw new UserFacingError(parsed.error);
    const me = household.me.id;
    const { amountCents, direction, settledOn } = parsed.value;
    await recordSettlement(household, {
      amountCents,
      from: direction === "to-me" ? other.id : me,
      to: direction === "to-me" ? me : other.id,
      settledOn,
    });
  });
  if (!result.ok) return { error: result.error };
  redirect("/money?settled=1");
}

export async function removeSettlementAction(id: string): Promise<ActionResult> {
  const result = await attempt(async () => {
    const household = await requireHousehold();
    await removeSettlement(household, id);
    return undefined;
  });
  refresh();
  return result;
}

