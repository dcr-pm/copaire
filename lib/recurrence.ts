/**
 * Weekly repeating items. Pure functions, no dependencies.
 *
 * Rules are stored as a small subset of the iCalendar RRULE format:
 *   FREQ=WEEKLY;BYDAY=MO,WE           every Monday and Wednesday
 *   FREQ=WEEKLY;BYDAY=FR;UNTIL=20270630  every Friday, last one on or before 30 June 2027
 * Dates here are local calendar dates in the family's time zone, as "YYYY-MM-DD".
 */
import { addDays } from "./time";

export const WEEKDAYS = [
  { code: "MO", short: "Mon", long: "Monday" },
  { code: "TU", short: "Tue", long: "Tuesday" },
  { code: "WE", short: "Wed", long: "Wednesday" },
  { code: "TH", short: "Thu", long: "Thursday" },
  { code: "FR", short: "Fri", long: "Friday" },
  { code: "SA", short: "Sat", long: "Saturday" },
  { code: "SU", short: "Sun", long: "Sunday" },
] as const;

export type Weekday = (typeof WEEKDAYS)[number]["code"];

export type Rule = { days: Weekday[]; until: string | null };

const CODES: readonly string[] = WEEKDAYS.map((d) => d.code);

export function isWeekday(v: unknown): v is Weekday {
  return typeof v === "string" && CODES.includes(v);
}

/** Monday-first weekday code of a local date. */
export function weekdayOf(date: string): Weekday {
  const [y, m, d] = date.split("-").map(Number);
  const sundayFirst = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return WEEKDAYS[(sundayFirst + 6) % 7].code;
}

function sortDays(days: Weekday[]): Weekday[] {
  return [...new Set(days)].sort((a, b) => CODES.indexOf(a) - CODES.indexOf(b));
}

export function formatRule(rule: Rule): string {
  const days = sortDays(rule.days);
  if (days.length === 0) throw new Error("A weekly rule needs at least one day");
  const until = rule.until ? `;UNTIL=${rule.until.replaceAll("-", "")}` : "";
  return `FREQ=WEEKLY;BYDAY=${days.join(",")}${until}`;
}

/** Reads a stored rule. Returns null for anything this app did not write. */
export function parseRule(text: string | null): Rule | null {
  if (!text) return null;
  const m = /^FREQ=WEEKLY;BYDAY=([A-Z,]+)(?:;UNTIL=(\d{4})(\d{2})(\d{2}))?$/.exec(text);
  if (!m) return null;
  const days = m[1].split(",");
  if (days.length === 0 || !days.every(isWeekday)) return null;
  return { days: sortDays(days as Weekday[]), until: m[2] ? `${m[2]}-${m[3]}-${m[4]}` : null };
}

/**
 * Every date the rule falls on, from `first` (the series' first date) onwards,
 * that is within [from, to). `first` itself always counts, even if it is not one of the days.
 */
export function occurrenceDates(rule: Rule, first: string, from: string, to: string): string[] {
  const start = from > first ? from : first;
  const end = rule.until && addDays(rule.until, 1) < to ? addDays(rule.until, 1) : to;
  const out: string[] = [];
  if (first >= from && first < end) out.push(first);
  for (let d = start; d < end; d = addDays(d, 1)) {
    if (d !== first && rule.days.includes(weekdayOf(d))) out.push(d);
  }
  return out;
}

/** "Every Monday and Wednesday", "Every weekday", "Every day". */
export function describeRule(rule: Rule): string {
  const days = sortDays(rule.days);
  let text: string;
  if (days.length === 7) text = "Every day";
  else if (days.join() === "MO,TU,WE,TH,FR") text = "Every weekday";
  else if (days.join() === "SA,SU") text = "Every weekend";
  else {
    const names = days.map((d) => WEEKDAYS[CODES.indexOf(d)].long);
    text = `Every ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`}`;
  }
  return text;
}
