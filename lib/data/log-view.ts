import "server-only";
import { categoryLabel } from "@/lib/categories";
import { formatLocalDate, formatTime, localDate } from "@/lib/time";
import type { LogEntry } from "./log";

/** One log entry, formatted in the family's time zone for screens, print and CSV. */
export type LogRow = {
  id: string;
  day: string;
  dayLabel: string;
  what: string;
  category: string;
  children: string;
  by: string;
  doneTime: string;
  scheduled: string | null;
  note: string | null;
  edited: boolean;
  /** "edited", or "edited by Sam" when the other parent changed it. */
  editedLabel: string | null;
  mine: boolean;
};

export function toLogRows(entries: LogEntry[], timeZone: string, opts: { youLabel: boolean }): LogRow[] {
  return entries.map((e) => {
    const day = localDate(e.doneAt, timeZone);
    const sched = e.scheduledFor;
    const schedDay = sched ? localDate(sched, timeZone) : null;
    return {
      id: e.id,
      day,
      dayLabel: formatLocalDate(day, { weekday: "long", month: "long", day: "numeric" }),
      what: e.title ?? categoryLabel(e.category),
      category: categoryLabel(e.category),
      children: e.children.map((c) => c.name).join(", "),
      by: e.doneBy ? (opts.youLabel && e.doneBy.isMe ? "You" : e.doneBy.displayName) : "Someone",
      doneTime: formatTime(e.doneAt, timeZone),
      scheduled:
        sched && schedDay
          ? `${schedDay === day ? "" : `${formatLocalDate(schedDay, { weekday: "short", month: "short", day: "numeric" })}, `}${formatTime(sched, timeZone)}`
          : null,
      note: e.note,
      edited: e.edited,
      editedLabel: !e.edited
        ? null
        : e.editedBy
          ? `edited by ${opts.youLabel && e.editedBy.isMe ? "you" : e.editedBy.displayName}`
          : "edited",
      mine: e.mine,
    };
  });
}

/** Groups rows by day, keeping order. */
export function byDay(rows: LogRow[]): { day: string; label: string; rows: LogRow[] }[] {
  const out: { day: string; label: string; rows: LogRow[] }[] = [];
  for (const r of rows) {
    const last = out.at(-1);
    if (last && last.day === r.day) last.rows.push(r);
    else out.push({ day: r.day, label: r.dayLabel, rows: [r] });
  }
  return out;
}
