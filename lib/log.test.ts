import { describe, expect, it } from "vitest";
import { csvCell, describeRange, filtersToQuery, parseLogFilters, rangeDates, toCsv } from "./log";

const today = "2026-12-10"; // Thursday
const ctx = { today, memberIds: ["m1"], childIds: ["c1"] };

describe("date ranges", () => {
  it("works out weeks and months", () => {
    expect(rangeDates("this-week", today)).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(rangeDates("last-week", today)).toEqual({ from: "2026-11-30", to: "2026-12-06" });
    expect(rangeDates("this-month", today)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(rangeDates("last-month", today)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(rangeDates("last-month", "2027-01-15")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(rangeDates("this-month", "2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });
  it("labels a range", () => {
    expect(describeRange("2026-12-01", "2026-12-31")).toBe("December 1 to 31, 2026");
    expect(describeRange("2026-12-28", "2027-01-03")).toBe("December 28, 2026 to January 3, 2027");
  });
});

describe("parseLogFilters", () => {
  it("defaults to this month and everyone", () => {
    expect(parseLogFilters({}, ctx)).toEqual({
      range: "this-month",
      from: "2026-12-01",
      to: "2026-12-31",
      person: null,
      child: null,
      category: null,
    });
  });
  it("keeps known values and drops unknown ones", () => {
    const f = parseLogFilters({ range: "last-month", person: "m1", child: "x", category: "meal" }, ctx);
    expect(f).toMatchObject({ range: "last-month", person: "m1", child: null, category: "meal" });
  });
  it("reads custom dates, in either order", () => {
    const f = parseLogFilters({ range: "custom", from: "2026-12-05", to: "2026-11-01" }, ctx);
    expect([f.from, f.to]).toEqual(["2026-11-01", "2026-12-05"]);
    expect(parseLogFilters({ range: "custom", from: "nope" }, ctx).range).toBe("this-month");
  });
  it("shows you by default, and everyone on request", () => {
    expect(parseLogFilters({}, { ...ctx, defaultPerson: "m1" }).person).toBe("m1");
    expect(parseLogFilters({ person: "all" }, { ...ctx, defaultPerson: "m1" }).person).toBeNull();
  });
  it("round-trips through the address", () => {
    const f = parseLogFilters({ range: "custom", from: "2026-11-01", to: "2026-11-30", category: "meal" }, ctx);
    const back = parseLogFilters(Object.fromEntries(new URLSearchParams(filtersToQuery(f))), { ...ctx, defaultPerson: "m1" });
    expect(back).toEqual(f);
  });
});

describe("CSV", () => {
  it("quotes and defuses formulas", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-5")).toBe("'-5");
  });
  it("builds a file Excel can open", () => {
    expect(toCsv(["A", "B"], [["1", "x\ny"]])).toBe('﻿A,B\r\n1,"x\ny"\r\n');
  });
});
