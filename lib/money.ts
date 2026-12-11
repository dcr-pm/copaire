/**
 * Shared expenses (EXP-1 to EXP-7). Pure functions. Amounts are whole cents.
 * Copaire records who paid; it never moves money.
 */

export const EXPENSE_CATEGORIES = [
  { key: "activity", label: "Activity" },
  { key: "school", label: "School" },
  { key: "clothing", label: "Clothing" },
  { key: "food", label: "Food" },
  { key: "care", label: "Care" },
  { key: "other", label: "Other" },
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["key"];

const LABELS = new Map<string, string>(EXPENSE_CATEGORIES.map((c) => [c.key, c.label]));

export function isExpenseCategory(v: unknown): v is ExpenseCategory {
  return typeof v === "string" && LABELS.has(v);
}

export function expenseCategoryLabel(key: string): string {
  return LABELS.get(key) ?? "Other";
}

/** Quick-amount chips beside the typed amount, in whole currency units. */
export const QUICK_AMOUNTS = [20, 45, 80, 120] as const;

export const SPLIT_PERCENTS = [50, 60, 40] as const;

export type ExpenseRecord = {
  amountCents: number;
  paidBy: string;
  spentOn: string;
  /** The family's split when it was logged: `splitMember` pays `splitPercent`. Null member: 50/50. */
  splitMember: string | null;
  splitPercent: number;
};

export type SettlementRecord = { amountCents: number; from: string; to: string; settledOn: string };

/** The share of an expense that `member` is responsible for, in cents. */
export function shareOf(e: ExpenseRecord, member: string, other: string): number {
  const pct = e.splitMember === member ? e.splitPercent : e.splitMember === other ? 100 - e.splitPercent : 50;
  return Math.round((e.amountCents * pct) / 100);
}

/**
 * What `other` owes `me`, in cents. Negative means `me` owes `other`.
 * Only expenses dated on or before `today` count; later ones are upcoming.
 * A settle-up brings the balance back toward zero (EXP-4).
 */
export function balance(
  expenses: ExpenseRecord[],
  settlements: SettlementRecord[],
  me: string,
  other: string,
  today: string,
): number {
  let owed = 0;
  for (const e of expenses) {
    if (e.spentOn > today) continue;
    if (e.paidBy === me) owed += e.amountCents - shareOf(e, me, other);
    else if (e.paidBy === other) owed -= e.amountCents - shareOf(e, other, me);
  }
  for (const s of settlements) {
    if (s.from === other && s.to === me) owed -= s.amountCents;
    else if (s.from === me && s.to === other) owed += s.amountCents;
  }
  return owed;
}

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(cents / 100);
}

/** "Sam owes you $33.50", "You owe Sam $12.00" or "All square". */
export function balanceLine(owedToMe: number, otherName: string, currency: string): string {
  if (owedToMe === 0) return "All square";
  return owedToMe > 0
    ? `${otherName} owes you ${formatMoney(owedToMe, currency)}`
    : `You owe ${otherName} ${formatMoney(-owedToMe, currency)}`;
}

/** "50/50", or "You 60 · Sam 40" from the signed-in parent's side. */
export function splitLabel(split: { memberId: string | null; percent: number }, me: string, otherName: string): string {
  if (!split.memberId || split.percent === 50) return "50/50";
  const mine = split.memberId === me ? split.percent : 100 - split.percent;
  return `You ${mine} · ${otherName} ${100 - mine}`;
}

/**
 * A typed amount like "45", "45.5" or "$1,045.50" in cents. Null when it isn't a
 * positive amount up to 100,000.
 */
export function parseAmount(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const s = raw.replace(/[\s$,]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  return cents >= 1 && cents <= 10_000_000 ? cents : null;
}
