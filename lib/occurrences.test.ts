import { describe, expect, it } from "vitest";
import { expandOccurrences, occurrenceKey, parseOccurrenceKey, type ItemRecord } from "./occurrences";

const TZ = "America/Toronto";
const S = "11111111-1111-4111-8111-111111111111";
const O = "22222222-2222-4222-8222-222222222222";
const A = "33333333-3333-4333-8333-333333333333";

function item(over: Partial<ItemRecord>): ItemRecord {
  return {
    id: A,
    category: "pick_up",
    title: null,
    child_ids: [],
    starts_at: "2026-12-07T20:30:00Z", // Monday 3:30 p.m. in Toronto
    responsible_member_id: null,
    note: null,
    recurrence_rule: null,
    series_id: null,
    occurrence_date: null,
    status: "planned",
    ...over,
  };
}

const series = item({ id: S, recurrence_rule: "FREQ=WEEKLY;BYDAY=MO,WE" });

describe("occurrence keys", () => {
  it("round-trips and rejects junk", () => {
    const ref = { kind: "series", seriesId: S, date: "2026-12-09" } as const;
    expect(parseOccurrenceKey(occurrenceKey(ref))).toEqual(ref);
    expect(parseOccurrenceKey(`i.${A}`)).toEqual({ kind: "item", itemId: A });
    expect(parseOccurrenceKey("i.nope")).toBeNull();
    expect(parseOccurrenceKey(`s.${S}.2026-02-30`)).toBeNull();
    expect(parseOccurrenceKey(42)).toBeNull();
  });
});

describe("expandOccurrences", () => {
  it("shows one-off items in range only", () => {
    const list = expandOccurrences([item({})], "2026-12-07", "2026-12-08", TZ);
    expect(list.map((o) => o.key)).toEqual([`i.${A}`]);
    expect(expandOccurrences([item({})], "2026-12-08", "2026-12-14", TZ)).toEqual([]);
  });

  it("works out a series at the same local time each week, across daylight saving", () => {
    const s = item({ id: S, recurrence_rule: "FREQ=WEEKLY;BYDAY=SU", starts_at: "2027-03-07T19:00:00Z" }); // 2 p.m. EST
    const list = expandOccurrences([s], "2027-03-07", "2027-03-15", TZ);
    expect(list.map((o) => o.startsAt.toISOString())).toEqual(["2027-03-07T19:00:00.000Z", "2027-03-14T18:00:00.000Z"]);
  });

  it("uses a stored occurrence instead of the rule for that date", () => {
    const moved = item({
      id: O,
      series_id: S,
      occurrence_date: "2026-12-09",
      starts_at: "2026-12-10T21:00:00Z", // moved to Thursday
      note: "Moved",
    });
    const list = expandOccurrences([series, moved], "2026-12-07", "2026-12-14", TZ);
    expect(list.map((o) => [o.key, o.date])).toEqual([
      [`s.${S}.2026-12-07`, "2026-12-07"],
      [`i.${O}`, "2026-12-09"],
    ]);
    expect(list[1].rule).toEqual({ days: ["MO", "WE"], until: null });
  });

  it("hides removed occurrences and keeps skipped ones", () => {
    const removed = item({ id: O, series_id: S, occurrence_date: "2026-12-07", status: "cancelled" });
    const skipped = item({
      id: A,
      series_id: S,
      occurrence_date: "2026-12-09",
      starts_at: "2026-12-09T20:30:00Z",
      status: "skipped",
    });
    const list = expandOccurrences([series, removed, skipped], "2026-12-07", "2026-12-10", TZ);
    expect(list.map((o) => [o.key, o.status])).toEqual([[`i.${A}`, "skipped"]]);
  });

  it("never shows the series row itself", () => {
    const list = expandOccurrences([series], "2026-12-01", "2026-12-07", TZ);
    expect(list).toEqual([]);
  });
});
