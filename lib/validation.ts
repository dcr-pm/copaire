/**
 * Form checks shared by server actions. Pure functions: they take plain values
 * and return either clean data or a message to show the person.
 */
import { isCategory, type CategoryKey } from "./categories";
import { isWeekday, type Rule, type Weekday } from "./recurrence";
import { isLocalDate, isValidTimeZone, localDate, zonedToUtc } from "./time";
import { isExpenseCategory, parseAmount, type ExpenseCategory } from "./money";

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const MAX_NAME = 40;
const MAX_DISPLAY = 50;
const MAX_NOTE = 500;
const MAX_TITLE = 80;
const MAX_CHILDREN = 12;
const DEFAULT_TZ = "America/Toronto";

function clean(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

export function parseEmail(raw: unknown): Result<string> {
  const email = clean(raw).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { ok: false, error: "Enter your email address, for example name@example.com." };
  }
  return { ok: true, value: email };
}

export type SetupInput = {
  timeZone: string;
  displayName: string;
  children: string[];
  otherParentName: string | null;
};

export function parseSetup(raw: {
  timeZone: unknown;
  displayName: unknown;
  children: unknown[];
  otherParentName: unknown;
}): Result<SetupInput> {
  const displayName = clean(raw.displayName);
  if (!displayName) return { ok: false, error: "Add your name so items can show who did them." };
  if (displayName.length > MAX_DISPLAY) return { ok: false, error: `Keep your name under ${MAX_DISPLAY} characters.` };

  const children = raw.children.map(clean).filter(Boolean);
  if (children.length === 0) return { ok: false, error: "Add at least one child. A first name or nickname is enough." };
  if (children.length > MAX_CHILDREN) return { ok: false, error: `You can add up to ${MAX_CHILDREN} children.` };
  if (children.some((c) => c.length > MAX_NAME)) {
    return { ok: false, error: `Keep each child's name under ${MAX_NAME} characters.` };
  }

  const other = clean(raw.otherParentName);
  if (other.length > MAX_DISPLAY) return { ok: false, error: `Keep the other parent's name under ${MAX_DISPLAY} characters.` };

  const tz = clean(raw.timeZone);
  return {
    ok: true,
    value: {
      timeZone: tz && isValidTimeZone(tz) ? tz : DEFAULT_TZ,
      displayName,
      children,
      otherParentName: other || null,
    },
  };
}

export type ItemInput = {
  category: CategoryKey;
  title: string | null;
  childIds: string[];
  startsAt: Date;
  responsibleMemberId: string | null;
  note: string | null;
  rule: Rule | null;
};

export function parseItem(
  raw: {
    category: unknown;
    title: unknown;
    childIds: unknown[];
    date: unknown;
    time: unknown;
    responsible: unknown;
    note: unknown;
    /** Weekday codes ticked under "Repeat". Empty or missing for a one-off item. */
    repeatDays?: unknown[];
    repeatUntil?: unknown;
  },
  ctx: { timeZone: string; childIds: string[]; memberIds: string[] },
): Result<ItemInput> {
  if (!isCategory(raw.category)) return { ok: false, error: "Choose what kind of item this is." };

  const childIds = raw.childIds.filter((v): v is string => typeof v === "string");
  if (childIds.length === 0) return { ok: false, error: "Choose at least one child." };
  if (childIds.some((id) => !ctx.childIds.includes(id))) {
    return { ok: false, error: "One of those children is no longer in your family. Refresh and try again." };
  }

  let startsAt: Date;
  try {
    startsAt = zonedToUtc(clean(raw.date), clean(raw.time), ctx.timeZone);
  } catch {
    return { ok: false, error: "Choose a date and a time." };
  }

  const responsible = clean(raw.responsible);
  let responsibleMemberId: string | null = null;
  if (responsible && responsible !== "none") {
    if (!ctx.memberIds.includes(responsible)) {
      return { ok: false, error: "Choose who is responsible again. That parent was not found." };
    }
    responsibleMemberId = responsible;
  }

  const title = clean(raw.title);
  if (title.length > MAX_TITLE) return { ok: false, error: `Keep the name under ${MAX_TITLE} characters.` };
  const note = typeof raw.note === "string" ? raw.note.trim() : "";
  if (note.length > MAX_NOTE) return { ok: false, error: `Keep the note under ${MAX_NOTE} characters.` };

  const days = (raw.repeatDays ?? []).filter(isWeekday) as Weekday[];
  let rule: Rule | null = null;
  if (days.length > 0) {
    const until = clean(raw.repeatUntil);
    if (until && !isLocalDate(until)) return { ok: false, error: "Choose a real date for the last repeat, or leave it empty." };
    if (until && until < localDate(startsAt, ctx.timeZone)) {
      return { ok: false, error: "The last repeat can't be before the first one. Change one of the dates." };
    }
    rule = { days, until: until || null };
  }

  return {
    ok: true,
    value: {
      category: raw.category,
      title: title || null,
      childIds,
      startsAt,
      responsibleMemberId,
      note: note || null,
      rule,
    },
  };
}

export function parseQuickAdd(
  raw: { category: unknown; childIds: unknown[]; note: unknown },
  ctx: { childIds: string[] },
): Result<{ category: CategoryKey; childIds: string[]; note: string | null }> {
  if (!isCategory(raw.category)) return { ok: false, error: "Choose what you did." };
  const childIds = raw.childIds.filter((v): v is string => typeof v === "string");
  if (childIds.length === 0) return { ok: false, error: "Choose which child this was for." };
  if (childIds.some((id) => !ctx.childIds.includes(id))) {
    return { ok: false, error: "One of those children is no longer in your family. Refresh and try again." };
  }
  const note = typeof raw.note === "string" ? raw.note.trim() : "";
  if (note.length > MAX_NOTE) return { ok: false, error: `Keep the note under ${MAX_NOTE} characters.` };
  return { ok: true, value: { category: raw.category, childIds, note: note || null } };
}

/** "This one" or "This and future ones". Anything else means this one, the safer choice. */
export function parseScope(raw: unknown): "one" | "future" {
  return raw === "future" ? "future" : "one";
}

export function parseName(raw: unknown, what: "child" | "parent"): Result<string> {
  const name = clean(raw);
  const max = what === "child" ? MAX_NAME : MAX_DISPLAY;
  if (!name) return { ok: false, error: what === "child" ? "Add a first name or nickname." : "Add a name." };
  if (name.length > max) return { ok: false, error: `Keep the name under ${max} characters.` };
  return { ok: true, value: name };
}

export type GameSettings = {
  weeklyGoal: number;
  lateWindowMinutes: 5 | 10 | 15;
  demeritsOn: boolean;
  /** Your share of shared expenses, or null to leave it as it is (no other parent yet). */
  mySplitPercent: 40 | 50 | 60 | null;
};

/** Family > Game settings (FAM-3). */
export function parseGameSettings(raw: {
  weeklyGoal: unknown;
  lateWindowMinutes: unknown;
  demeritsOn: unknown;
  split?: unknown;
}): Result<GameSettings> {
  const goal = Number(clean(raw.weeklyGoal));
  if (!Number.isInteger(goal) || goal < 1 || goal > 500) {
    return { ok: false, error: "Enter a weekly family goal from 1 to 500." };
  }
  const late = Number(clean(raw.lateWindowMinutes));
  if (late !== 5 && late !== 10 && late !== 15) {
    return { ok: false, error: "Choose 5, 10 or 15 minutes for when something counts as late." };
  }
  const split = raw.split == null || raw.split === "" ? null : Number(clean(raw.split));
  if (split !== null && split !== 40 && split !== 50 && split !== 60) {
    return { ok: false, error: "Choose how to split shared expenses." };
  }
  return {
    ok: true,
    value: { weeklyGoal: goal, lateWindowMinutes: late, demeritsOn: raw.demeritsOn === "on", mySplitPercent: split },
  };
}

export type ExpenseInput = {
  amountCents: number;
  category: ExpenseCategory;
  childIds: string[];
  paidBy: string;
  spentOn: string;
  description: string | null;
};

const MAX_DESCRIPTION = 80;

/** Money > Add expense (EXP-1). */
export function parseExpense(
  raw: { amount: unknown; category: unknown; childIds: unknown[]; paidBy: unknown; spentOn: unknown; description: unknown },
  ctx: { childIds: string[]; memberIds: string[] },
): Result<ExpenseInput> {
  const amountCents = parseAmount(raw.amount);
  if (amountCents === null) return { ok: false, error: "Enter an amount, for example 45 or 45.50." };
  if (!isExpenseCategory(raw.category)) return { ok: false, error: "Choose what it was for." };
  const childIds = raw.childIds.filter((v): v is string => typeof v === "string");
  if (childIds.length === 0) return { ok: false, error: "Choose which child this was for." };
  if (childIds.some((id) => !ctx.childIds.includes(id))) {
    return { ok: false, error: "One of those children is no longer in your family. Refresh and try again." };
  }
  if (typeof raw.paidBy !== "string" || !ctx.memberIds.includes(raw.paidBy)) {
    return { ok: false, error: "Choose who paid." };
  }
  if (!isLocalDate(raw.spentOn)) return { ok: false, error: "Choose the date." };
  const description = clean(raw.description);
  if (description.length > MAX_DESCRIPTION) {
    return { ok: false, error: `Keep the description under ${MAX_DESCRIPTION} characters.` };
  }
  return {
    ok: true,
    value: { amountCents, category: raw.category, childIds, paidBy: raw.paidBy, spentOn: raw.spentOn, description: description || null },
  };
}

/** Money > Record a settle-up (EXP-4). */
export function parseSettlement(
  raw: { amount: unknown; direction: unknown; settledOn: unknown },
): Result<{ amountCents: number; direction: "to-me" | "from-me"; settledOn: string }> {
  const amountCents = parseAmount(raw.amount);
  if (amountCents === null) return { ok: false, error: "Enter the amount that was paid back." };
  if (raw.direction !== "to-me" && raw.direction !== "from-me") return { ok: false, error: "Choose who paid whom." };
  if (!isLocalDate(raw.settledOn)) return { ok: false, error: "Choose the date." };
  return { ok: true, value: { amountCents, direction: raw.direction, settledOn: raw.settledOn } };
}
