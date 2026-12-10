/**
 * Effort log filters and export. Pure functions.
 */
import { isCategory, type CategoryKey } from "./categories";
import { addDays, addMonths, formatLocalDate, isLocalDate, startOfMonth, startOfWeek } from "./time";

export const RANGES = [
  { key: "this-week", label: "This week" },
  { key: "last-week", label: "Last week" },
  { key: "this-month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "custom", label: "Pick dates" },
] as const;

export type RangeKey = (typeof RANGES)[number]["key"];

export type LogFilters = {
  range: RangeKey;
  /** First local date, inclusive. */
  from: string;
  /** Last local date, inclusive. */
  to: string;
  person: string | null;
  child: string | null;
  category: CategoryKey | null;
};

const MAX_DAYS = 366;

export function rangeDates(range: Exclude<RangeKey, "custom">, today: string): { from: string; to: string } {
  switch (range) {
    case "this-week":
      return { from: startOfWeek(today), to: addDays(startOfWeek(today), 6) };
    case "last-week":
      return { from: addDays(startOfWeek(today), -7), to: addDays(startOfWeek(today), -1) };
    case "this-month":
      return { from: startOfMonth(today), to: addDays(addMonths(today, 1), -1) };
    case "last-month":
      return { from: addMonths(today, -1), to: addDays(startOfMonth(today), -1) };
  }
}

type Raw = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

/**
 * Reads filters from the address. Unknown values fall back to "all" and this month.
 * With no person in the address it shows `defaultPerson` (you); "all" shows everyone.
 */
export function parseLogFilters(
  raw: Raw,
  ctx: { today: string; memberIds: string[]; childIds: string[]; defaultPerson?: string },
): LogFilters {
  const rangeRaw = one(raw.range);
  let range: RangeKey = RANGES.some((r) => r.key === rangeRaw) ? (rangeRaw as RangeKey) : "this-month";
  let from: string;
  let to: string;
  if (range === "custom") {
    const f = one(raw.from);
    const t = one(raw.to);
    if (isLocalDate(f) && isLocalDate(t)) {
      [from, to] = f <= t ? [f, t] : [t, f];
      if (addDays(from, MAX_DAYS) < to) from = addDays(to, -MAX_DAYS);
    } else {
      range = "this-month";
      ({ from, to } = rangeDates(range, ctx.today));
    }
  } else {
    ({ from, to } = rangeDates(range, ctx.today));
  }
  const person = one(raw.person);
  const child = one(raw.child);
  const category = one(raw.category);
  return {
    range,
    from,
    to,
    person: ctx.memberIds.includes(person)
      ? person
      : raw.person === undefined && ctx.defaultPerson && ctx.memberIds.includes(ctx.defaultPerson)
        ? ctx.defaultPerson
        : null,
    child: ctx.childIds.includes(child) ? child : null,
    category: isCategory(category) ? category : null,
  };
}

/** The filters as address parameters, for links to the export and print views. */
export function filtersToQuery(f: LogFilters): string {
  const p = new URLSearchParams({ range: f.range });
  if (f.range === "custom") {
    p.set("from", f.from);
    p.set("to", f.to);
  }
  p.set("person", f.person ?? "all");
  if (f.child) p.set("child", f.child);
  if (f.category) p.set("category", f.category);
  return p.toString();
}

/** "December 1 to 31, 2026" style label for a date range. */
export function describeRange(from: string, to: string): string {
  if (from === to) return formatLocalDate(from, { month: "long", day: "numeric", year: "numeric" });
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const sameMonth = sameYear && from.slice(5, 7) === to.slice(5, 7);
  const start = formatLocalDate(from, sameYear ? { month: "long", day: "numeric" } : { month: "long", day: "numeric", year: "numeric" });
  const end = sameMonth
    ? `${Number(to.slice(8))}, ${to.slice(0, 4)}`
    : formatLocalDate(to, { month: "long", day: "numeric", year: "numeric" });
  return `${start} to ${end}`;
}

/**
 * One CSV cell. Quotes when needed, and stops spreadsheet apps from treating
 * a note that starts with = + - or @ as a formula.
 */
export function csvCell(value: string): string {
  let v = value;
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\n\r]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v;
}

export function toCsv(header: string[], rows: string[][]): string {
  // The byte order mark helps Excel open accented names correctly.
  return "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
