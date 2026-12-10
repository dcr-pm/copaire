/**
 * Turns stored items into the occurrences a screen shows for a range of local dates.
 * Pure: takes plain rows, returns plain objects. See the milestone 2 migration for
 * how series and occurrence rows are stored.
 */
import { isLocalDate, localDate, localTime, zonedToUtc } from "./time";
import { occurrenceDates, parseRule, type Rule } from "./recurrence";

export type ItemStatus = "planned" | "skipped" | "cancelled";

export type ItemRecord = {
  id: string;
  category: string;
  title: string | null;
  child_ids: string[];
  starts_at: string;
  responsible_member_id: string | null;
  note: string | null;
  recurrence_rule: string | null;
  series_id: string | null;
  occurrence_date: string | null;
  status: string;
};

export type Planned = {
  /** Stable id for the screen and for actions. See occurrenceKey. */
  key: string;
  /** The stored item, or null while the occurrence exists only in its series' rule. */
  itemId: string | null;
  seriesId: string | null;
  /** The series date this stands for, or the local date of a one-off item. */
  date: string;
  startsAt: Date;
  category: string;
  title: string | null;
  childIds: string[];
  responsibleId: string | null;
  note: string | null;
  status: "planned" | "skipped";
  /** The repeat rule when this belongs to a series. */
  rule: Rule | null;
};

export type OccurrenceRef =
  | { kind: "item"; itemId: string }
  | { kind: "series"; seriesId: string; date: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "i.<item id>" for a stored item, "s.<series id>.<date>" for an occurrence not stored yet. */
export function occurrenceKey(ref: OccurrenceRef): string {
  return ref.kind === "item" ? `i.${ref.itemId}` : `s.${ref.seriesId}.${ref.date}`;
}

export function parseOccurrenceKey(key: unknown): OccurrenceRef | null {
  if (typeof key !== "string") return null;
  const parts = key.split(".");
  if (parts[0] === "i" && parts.length === 2 && UUID.test(parts[1])) return { kind: "item", itemId: parts[1] };
  if (parts[0] === "s" && parts.length === 3 && UUID.test(parts[1]) && isLocalDate(parts[2])) {
    return { kind: "series", seriesId: parts[1], date: parts[2] };
  }
  return null;
}

/** Where and when an occurrence of a series falls. */
export function seriesOccurrenceStart(series: Pick<ItemRecord, "starts_at">, date: string, timeZone: string): Date {
  return zonedToUtc(date, localTime(new Date(series.starts_at), timeZone), timeZone);
}

/**
 * Every occurrence to show for local dates in [from, to), in time order.
 * `items` may hold more than the range needs; anything outside it is left out.
 * Removed (cancelled) occurrences are never returned.
 */
export function expandOccurrences(items: ItemRecord[], from: string, to: string, timeZone: string): Planned[] {
  const series = new Map<string, ItemRecord>();
  for (const i of items) if (i.recurrence_rule && !i.series_id) series.set(i.id, i);

  const overridden = new Set<string>();
  const out: Planned[] = [];
  const inRange = (d: string) => d >= from && d < to;

  for (const i of items) {
    if (i.recurrence_rule && !i.series_id) continue;
    if (i.series_id && i.occurrence_date) overridden.add(`${i.series_id}.${i.occurrence_date}`);
    if (i.status === "cancelled") continue;
    const startsAt = new Date(i.starts_at);
    const day = localDate(startsAt, timeZone);
    if (!inRange(day)) continue;
    const parent = i.series_id ? series.get(i.series_id) : undefined;
    out.push({
      key: occurrenceKey({ kind: "item", itemId: i.id }),
      itemId: i.id,
      seriesId: i.series_id,
      date: i.occurrence_date ?? day,
      startsAt,
      category: i.category,
      title: i.title,
      childIds: i.child_ids,
      responsibleId: i.responsible_member_id,
      note: i.note,
      status: i.status === "skipped" ? "skipped" : "planned",
      rule: parent ? parseRule(parent.recurrence_rule) : null,
    });
  }

  for (const s of series.values()) {
    const rule = parseRule(s.recurrence_rule);
    if (!rule) continue;
    const first = localDate(new Date(s.starts_at), timeZone);
    for (const date of occurrenceDates(rule, first, from, to)) {
      if (overridden.has(`${s.id}.${date}`)) continue;
      out.push({
        key: occurrenceKey({ kind: "series", seriesId: s.id, date }),
        itemId: null,
        seriesId: s.id,
        date,
        startsAt: seriesOccurrenceStart(s, date, timeZone),
        category: s.category,
        title: s.title,
        childIds: s.child_ids,
        responsibleId: s.responsible_member_id,
        note: s.note,
        status: "planned",
        rule,
      });
    }
  }

  return out.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.key.localeCompare(b.key));
}
