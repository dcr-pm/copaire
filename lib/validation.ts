/**
 * Form checks shared by server actions. Pure functions: they take plain values
 * and return either clean data or a message to show the person.
 */
import { isCategory, type CategoryKey } from "./categories";
import { isValidTimeZone, zonedToUtc } from "./time";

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

  return {
    ok: true,
    value: {
      category: raw.category,
      title: title || null,
      childIds,
      startsAt,
      responsibleMemberId,
      note: note || null,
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
