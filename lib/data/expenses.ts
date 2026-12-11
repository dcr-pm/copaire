import "server-only";
import type { ExpenseRecord, SettlementRecord } from "@/lib/money";
import type { ExpenseInput } from "@/lib/validation";
import { getSession } from "./session";
import { UserFacingError, type Household } from "./types";

export type Expense = ExpenseRecord & {
  id: string;
  category: string;
  childIds: string[];
  description: string | null;
  createdBy: string;
  edited: boolean;
};

export type Settlement = SettlementRecord & { id: string; createdBy: string };

type ExpenseRow = {
  id: string;
  amount_cents: number;
  category: string;
  child_ids: string[];
  paid_by_member_id: string;
  spent_on: string;
  description: string | null;
  split_member_id: string | null;
  split_percent: number;
  created_by: string;
  edited_at: string | null;
};

const EXPENSE_COLUMNS =
  "id, amount_cents, category, child_ids, paid_by_member_id, spent_on, description, split_member_id, split_percent, created_by, edited_at";

/** Plenty for years of family spending. */
const MAX_ROWS = 10000;

function toExpense(r: ExpenseRow): Expense {
  return {
    id: r.id,
    amountCents: r.amount_cents,
    category: r.category,
    childIds: r.child_ids,
    paidBy: r.paid_by_member_id,
    spentOn: r.spent_on,
    description: r.description,
    splitMember: r.split_member_id,
    splitPercent: r.split_percent,
    createdBy: r.created_by,
    edited: r.edited_at !== null,
  };
}

async function db() {
  const session = await getSession();
  if (!session) throw new UserFacingError("Your session has ended. Sign in again to continue.");
  return session.supabase;
}

/** Every expense and settle-up in the family, newest first. */
export async function getMoney(household: Household): Promise<{ expenses: Expense[]; settlements: Settlement[] }> {
  const supabase = await db();
  const fid = household.family.id;
  const [ex, st] = await Promise.all([
    supabase.from("expense").select(EXPENSE_COLUMNS).eq("family_id", fid).order("spent_on", { ascending: false }).order("created_at", { ascending: false }).limit(MAX_ROWS),
    supabase.from("settlement").select("id, amount_cents, from_member_id, to_member_id, settled_on, created_by").eq("family_id", fid).order("settled_on", { ascending: false }).limit(MAX_ROWS),
  ]);
  if (ex.error || st.error) throw new Error("Could not load expenses");
  return {
    expenses: (ex.data as ExpenseRow[]).map(toExpense),
    settlements: (
      st.data as { id: string; amount_cents: number; from_member_id: string; to_member_id: string; settled_on: string; created_by: string }[]
    ).map((r) => ({ id: r.id, amountCents: r.amount_cents, from: r.from_member_id, to: r.to_member_id, settledOn: r.settled_on, createdBy: r.created_by })),
  };
}

export async function getExpense(household: Household, id: string): Promise<Expense | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await (await db()).from("expense").select(EXPENSE_COLUMNS).eq("family_id", household.family.id).eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load expense");
  return data ? toExpense(data as ExpenseRow) : null;
}

/** Expenses dated after today, soonest first, for Today's "Coming up" (EXP-8). */
export async function getUpcomingExpenses(household: Household, today: string, until: string, limit: number): Promise<Expense[]> {
  const { data, error } = await (await db())
    .from("expense")
    .select(EXPENSE_COLUMNS)
    .eq("family_id", household.family.id)
    .gt("spent_on", today)
    .lte("spent_on", until)
    .order("spent_on")
    .limit(limit);
  if (error) throw new Error("Could not load upcoming expenses");
  return (data as ExpenseRow[]).map(toExpense);
}

function row(household: Household, e: ExpenseInput) {
  return {
    amount_cents: e.amountCents,
    category: e.category,
    child_ids: e.childIds,
    paid_by_member_id: e.paidBy,
    spent_on: e.spentOn,
    description: e.description,
  };
}

export async function addExpense(household: Household, e: ExpenseInput): Promise<void> {
  const { error } = await (await db())
    .from("expense")
    .insert({ ...row(household, e), family_id: household.family.id, created_by: household.me.id });
  if (error) throw new Error("Could not save expense");
}

/** Only the person who logged an expense can change it (EXP-6). */
export async function updateExpense(household: Household, id: string, e: ExpenseInput): Promise<void> {
  const { data, error } = await (await db())
    .from("expense")
    .update(row(household, e))
    .eq("id", id)
    .eq("created_by", household.me.id)
    .select("id");
  if (error) throw new Error("Could not save expense");
  if (!data?.length) throw new UserFacingError("Only the person who logged this expense can change it.");
}

export async function removeExpense(household: Household, id: string): Promise<void> {
  const { data, error } = await (await db()).from("expense").delete().eq("id", id).eq("created_by", household.me.id).select("id");
  if (error) throw new Error("Could not remove expense");
  if (!data?.length) throw new UserFacingError("Only the person who logged this expense can remove it.");
}

export async function recordSettlement(
  household: Household,
  s: { amountCents: number; from: string; to: string; settledOn: string },
): Promise<void> {
  const { error } = await (await db()).from("settlement").insert({
    family_id: household.family.id,
    amount_cents: s.amountCents,
    from_member_id: s.from,
    to_member_id: s.to,
    settled_on: s.settledOn,
    created_by: household.me.id,
  });
  if (error) throw new Error("Could not record the settle-up");
}

export async function removeSettlement(household: Household, id: string): Promise<void> {
  const { data, error } = await (await db()).from("settlement").delete().eq("id", id).eq("created_by", household.me.id).select("id");
  if (error) throw new Error("Could not remove the settle-up");
  if (!data?.length) throw new UserFacingError("Only the person who recorded this settle-up can remove it.");
}
