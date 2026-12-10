import "server-only";
import { categoryLabel } from "@/lib/categories";
import { parseLogFilters, type LogFilters } from "@/lib/log";
import { localDate } from "@/lib/time";
import { getLog } from "./log";
import type { Household } from "./types";

/** Reads log filters from address parameters for this household. */
export function filtersFor(household: Household, params: Record<string, string | string[] | undefined>): LogFilters {
  return parseLogFilters(params, {
    today: localDate(new Date(), household.family.timeZone),
    memberIds: household.members.map((m) => m.id),
    childIds: household.children.map((c) => c.id),
    defaultPerson: household.me.id,
  });
}

/** "Done by Ana · Mia · Pick-up", for headings on exports. */
export function describeFilters(household: Household, f: LogFilters): string {
  const person = household.members.find((m) => m.id === f.person);
  const child = household.children.find((c) => c.id === f.child);
  return [
    person ? `Done by ${person.displayName}` : "Everyone",
    child ? child.name : "All children",
    f.category ? categoryLabel(f.category) : "Everything",
  ].join(" · ");
}

export { getLog };
