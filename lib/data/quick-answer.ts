import "server-only";
import { categoryLabel } from "@/lib/categories";
import { quickAnswer } from "@/lib/quick-answer";
import { addDays, formatDayLabel, formatTime, localDate } from "@/lib/time";
import { getLog } from "./log";
import type { Household } from "./types";

/** How far back the quick answer looks. */
const DAYS_BACK = 90;

export type Answer = {
  id: string;
  what: string;
  children: string;
  who: string;
  mine: boolean;
  when: string;
  note: string | null;
};

/** The logged entries that best answer a question like "did anyone pack the inhaler?". */
export async function getQuickAnswer(household: Household, query: string): Promise<Answer[]> {
  const tz = household.family.timeZone;
  const now = new Date();
  const today = localDate(now, tz);
  const { entries } = await getLog(household, {
    range: "custom",
    from: addDays(today, -DAYS_BACK),
    to: today,
    person: null,
    child: null,
    category: null,
  });
  const searchable = entries.map((e) => ({
    e,
    doneAt: e.doneAt,
    text: [e.title ?? "", e.note ?? "", categoryLabel(e.category), ...e.children.map((c) => c.name)].join(" "),
  }));
  return quickAnswer(query, searchable).map(({ e }) => ({
    id: e.id,
    what: e.title ?? categoryLabel(e.category),
    children: e.children.map((c) => c.name).join(", "),
    who: e.mine ? "You" : (e.doneBy?.displayName ?? "Someone"),
    mine: e.mine,
    when: `${formatDayLabel(e.doneAt, now, tz)}, ${formatTime(e.doneAt, tz)}`,
    note: e.note,
  }));
}
