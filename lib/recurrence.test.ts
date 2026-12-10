import { describe, expect, it } from "vitest";
import { describeRule, formatRule, occurrenceDates, parseRule, weekdayOf } from "./recurrence";

describe("weekly rules", () => {
  it("round-trips a rule", () => {
    const text = formatRule({ days: ["WE", "MO", "MO"], until: "2027-06-30" });
    expect(text).toBe("FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270630");
    expect(parseRule(text)).toEqual({ days: ["MO", "WE"], until: "2027-06-30" });
    expect(parseRule("FREQ=WEEKLY;BYDAY=FR")).toEqual({ days: ["FR"], until: null });
  });

  it("rejects rules it did not write", () => {
    expect(parseRule("FREQ=DAILY")).toBeNull();
    expect(parseRule("FREQ=WEEKLY;BYDAY=XX")).toBeNull();
    expect(parseRule(null)).toBeNull();
    expect(() => formatRule({ days: [], until: null })).toThrow();
  });

  it("knows the day of the week", () => {
    expect(weekdayOf("2026-12-07")).toBe("MO");
    expect(weekdayOf("2026-12-13")).toBe("SU");
    expect(weekdayOf("2024-02-29")).toBe("TH");
  });

  it("lists the dates in a range", () => {
    const rule = { days: ["MO", "WE"] as const, until: null };
    // First date is Monday 7 December 2026.
    expect(occurrenceDates({ ...rule, days: [...rule.days] }, "2026-12-07", "2026-12-07", "2026-12-21")).toEqual([
      "2026-12-07",
      "2026-12-09",
      "2026-12-14",
      "2026-12-16",
    ]);
  });

  it("starts no earlier than the first date, and always includes it", () => {
    // First date is a Tuesday, rule is Mondays only.
    expect(occurrenceDates({ days: ["MO"], until: null }, "2026-12-08", "2026-12-01", "2026-12-22")).toEqual([
      "2026-12-08",
      "2026-12-14",
      "2026-12-21",
    ]);
  });

  it("stops at the last date, inclusive", () => {
    expect(occurrenceDates({ days: ["FR"], until: "2026-12-18" }, "2026-12-04", "2026-12-01", "2027-01-31")).toEqual([
      "2026-12-04",
      "2026-12-11",
      "2026-12-18",
    ]);
    // Ended before it started: nothing.
    expect(occurrenceDates({ days: ["FR"], until: "2026-12-03" }, "2026-12-04", "2026-12-01", "2027-01-31")).toEqual([]);
  });

  it("works across a year end and a daylight-saving change", () => {
    expect(occurrenceDates({ days: ["TH"], until: null }, "2026-12-24", "2026-12-28", "2027-01-15")).toEqual([
      "2026-12-31",
      "2027-01-07",
      "2027-01-14",
    ]);
    expect(occurrenceDates({ days: ["SU"], until: null }, "2027-03-07", "2027-03-07", "2027-03-15")).toEqual([
      "2027-03-07",
      "2027-03-14",
    ]);
  });

  it("describes a rule in plain words", () => {
    expect(describeRule({ days: ["MO"], until: null })).toBe("Every Monday");
    expect(describeRule({ days: ["MO", "WE", "FR"], until: null })).toBe("Every Monday, Wednesday and Friday");
    expect(describeRule({ days: ["MO", "TU", "WE", "TH", "FR"], until: null })).toBe("Every weekday");
  });
});
