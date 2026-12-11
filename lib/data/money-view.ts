import "server-only";
import { balance, balanceLine, expenseCategoryLabel, formatMoney, splitLabel } from "@/lib/money";
import { formatLocalDate, localDate } from "@/lib/time";
import { getMoney, type Expense } from "./expenses";
import type { Household, Member } from "./types";

export type ExpenseRow = {
  id: string;
  what: string;
  date: string;
  children: string;
  category: string;
  paidBy: string;
  initials: string;
  mine: boolean;
  amount: string;
  upcoming: boolean;
  edited: boolean;
  canEdit: boolean;
};

export type MoneyView = {
  month: string;
  thisMonth: string;
  other: Member | null;
  balanceLine: string | null;
  owedToMe: number;
  splitLabel: string;
  paidLine: string | null;
  totalLine: string;
  rows: ExpenseRow[];
  settlements: { id: string; line: string; date: string; canRemove: boolean }[];
};

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].length <= 2 ? words[0].toUpperCase() : words[0][0].toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function expenseRow(e: Expense, household: Household, today: string): ExpenseRow {
  const payer = household.members.find((m) => m.id === e.paidBy);
  const kids = e.childIds.map((id) => household.children.find((c) => c.id === id)?.name).filter(Boolean);
  const currency = household.family.currency;
  return {
    id: e.id,
    what: e.description ?? expenseCategoryLabel(e.category),
    date: formatLocalDate(e.spentOn, { month: "short", day: "numeric" }),
    children: kids.length === household.children.length && kids.length > 1 ? "Both" : kids.join(", "),
    category: expenseCategoryLabel(e.category),
    paidBy: payer ? (payer.isMe ? "you" : payer.displayName) : "someone",
    initials: payer ? initials(payer.isMe ? household.me.displayName : payer.displayName) : "?",
    mine: e.paidBy === household.me.id,
    amount: formatMoney(e.amountCents, currency),
    upcoming: e.spentOn > today,
    edited: e.edited,
    canEdit: e.createdBy === household.me.id,
  };
}

/** Everything the Money screen shows for one month (EXP-2, EXP-5). */
export async function getMoneyView(household: Household, month: string): Promise<MoneyView> {
  const tz = household.family.timeZone;
  const today = localDate(new Date(), tz);
  const me = household.me.id;
  const other = household.members.find((m) => !m.isMe) ?? null;
  const currency = household.family.currency;
  const { expenses, settlements } = await getMoney(household);
  const inMonth = expenses.filter((e) => e.spentOn.slice(0, 7) === month.slice(0, 7));

  const owed = other ? balance(expenses, settlements, me, other.id, today) : 0;
  const paidBy = (id: string) => inMonth.filter((e) => e.paidBy === id).reduce((a, e) => a + e.amountCents, 0);
  const total = inMonth.reduce((a, e) => a + e.amountCents, 0);

  return {
    month,
    thisMonth: today.slice(0, 7) + "-01",
    other,
    balanceLine: other ? balanceLine(owed, other.displayName, currency) : null,
    owedToMe: owed,
    splitLabel: other ? splitLabel(household.family.expenseSplit, me, other.displayName) : "50/50",
    paidLine: other
      ? `You paid ${formatMoney(paidBy(me), currency)} · ${other.displayName} paid ${formatMoney(paidBy(other.id), currency)}`
      : null,
    totalLine: `${formatMoney(total, currency)} total`,
    rows: inMonth.map((e) => expenseRow(e, household, today)),
    settlements: settlements
      .filter((s) => s.settledOn.slice(0, 7) === month.slice(0, 7))
      .map((s) => {
        const name = (id: string) => (id === me ? "You" : household.members.find((m) => m.id === id)?.displayName ?? "Someone");
        const to = s.to === me ? "you" : name(s.to);
        return {
          id: s.id,
          line: `${name(s.from)} paid ${to} back ${formatMoney(s.amountCents, currency)}`,
          date: formatLocalDate(s.settledOn, { month: "short", day: "numeric" }),
          canRemove: s.createdBy === me,
        };
      }),
  };
}
