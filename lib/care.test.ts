import { describe, expect, it } from "vitest";
import { formatDuration, totalMinutes } from "./care";

describe("care time", () => {
  it("formats durations plainly", () => {
    expect(formatDuration(0)).toBe("0 min");
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(60)).toBe("1 h");
    expect(formatDuration(90.4)).toBe("1 h 30 min");
  });

  it("totals finished sessions in the week only", () => {
    const d = (s: string) => new Date(s);
    const sessions = [
      { startedAt: d("2026-12-08T15:00:00Z"), endedAt: d("2026-12-08T16:30:00Z") },
      { startedAt: d("2026-12-09T15:00:00Z"), endedAt: null }, // still running
      { startedAt: d("2026-12-01T15:00:00Z"), endedAt: d("2026-12-01T16:00:00Z") }, // last week
    ];
    expect(totalMinutes(sessions, d("2026-12-07T05:00:00Z"), d("2026-12-14T05:00:00Z"))).toBe(90);
  });
});
