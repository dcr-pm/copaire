import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  daysBetween,
  formatWeekRange,
  isLocalDate,
  startOfMonth,
  startOfWeek,
  dayBounds,
  formatDayLabel,
  formatTime,
  isValidTimeZone,
  localDate,
  localTime,
  zonedToUtc,
} from "./time";

const TO = "America/Toronto";
const VAN = "America/Vancouver";

describe("zonedToUtc", () => {
  it("converts a Toronto winter time (UTC-5)", () => {
    expect(zonedToUtc("2026-12-01", "15:30", TO).toISOString()).toBe("2026-12-01T20:30:00.000Z");
  });
  it("converts a Toronto summer time (UTC-4)", () => {
    expect(zonedToUtc("2026-07-01", "08:00", TO).toISOString()).toBe("2026-07-01T12:00:00.000Z");
  });
  it("handles the spring-forward day", () => {
    // 2026-03-08: clocks jump from 2:00 to 3:00 in Toronto.
    expect(zonedToUtc("2026-03-08", "01:30", TO).toISOString()).toBe("2026-03-08T06:30:00.000Z");
    expect(zonedToUtc("2026-03-08", "03:30", TO).toISOString()).toBe("2026-03-08T07:30:00.000Z");
  });
  it("handles the fall-back day", () => {
    expect(zonedToUtc("2026-11-01", "12:00", TO).toISOString()).toBe("2026-11-01T17:00:00.000Z");
  });
  it("rejects nonsense", () => {
    expect(() => zonedToUtc("2026-13-01", "10:00", TO)).toThrow();
    expect(() => zonedToUtc("2026-12-01", "25:00", TO)).toThrow();
    expect(() => zonedToUtc("tomorrow", "10:00", TO)).toThrow();
  });
  it("round-trips with localDate and localTime", () => {
    const d = zonedToUtc("2026-12-24", "07:45", VAN);
    expect(localDate(d, VAN)).toBe("2026-12-24");
    expect(localTime(d, VAN)).toBe("07:45");
  });
});

describe("dayBounds", () => {
  it("covers the local day, not the UTC day", () => {
    // 11 p.m. in Toronto is already the next day in UTC.
    const now = new Date("2026-12-02T04:00:00Z");
    const { start, end } = dayBounds(now, TO);
    expect(start.toISOString()).toBe("2026-12-01T05:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-02T05:00:00.000Z");
  });
  it("is 23 hours long on the spring-forward day", () => {
    const { start, end } = dayBounds(new Date("2026-03-08T15:00:00Z"), TO);
    expect((end.getTime() - start.getTime()) / 3_600_000).toBe(23);
  });
});

describe("addDays", () => {
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
});

describe("labels", () => {
  const now = new Date("2026-12-01T15:00:00Z");
  it("says Today and Tomorrow", () => {
    expect(formatDayLabel(new Date("2026-12-01T22:00:00Z"), now, TO)).toBe("Today");
    expect(formatDayLabel(new Date("2026-12-02T22:00:00Z"), now, TO)).toBe("Tomorrow");
    expect(formatDayLabel(new Date("2026-12-04T22:00:00Z"), now, TO)).toMatch(/Dec/);
  });
  it("formats the time in the family's zone", () => {
    expect(formatTime(new Date("2026-12-01T20:30:00Z"), TO)).toMatch(/^3:30/);
  });
  it("validates time zones", () => {
    expect(isValidTimeZone(TO)).toBe(true);
    expect(isValidTimeZone("Mars/Base")).toBe(false);
  });
});

describe("calendar dates", () => {
  it("finds the Monday and the month", () => {
    expect(startOfWeek("2026-12-10")).toBe("2026-12-07");
    expect(startOfWeek("2026-12-07")).toBe("2026-12-07");
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07");
    expect(startOfWeek("2027-01-01")).toBe("2026-12-28");
    expect(startOfMonth("2026-12-10")).toBe("2026-12-01");
    expect(addMonths("2026-12-10", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-31", -1)).toBe("2025-12-01");
    expect(daysBetween("2026-12-01", "2027-01-01")).toBe(31);
  });
  it("checks dates", () => {
    expect(isLocalDate("2024-02-29")).toBe(true);
    expect(isLocalDate("2026-02-29")).toBe(false);
    expect(isLocalDate("2026-1-01")).toBe(false);
    expect(isLocalDate(null)).toBe(false);
  });
  it("labels a week", () => {
    expect(formatWeekRange("2026-12-07")).toBe("Dec 7 to 13, 2026");
    expect(formatWeekRange("2026-11-30")).toBe("Nov 30 to Dec 6, 2026");
    expect(formatWeekRange("2026-12-28")).toBe("Dec 28, 2026 to Jan 3, 2027");
  });
});
