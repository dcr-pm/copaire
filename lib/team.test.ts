import { describe, expect, it } from "vitest";
import { goalLine, teamWeek } from "./team";

describe("same team weekly goal", () => {
  const today = "2026-12-10"; // Thursday; week starts Monday 2026-12-07
  it("counts everything done this week together, by category", () => {
    const t = teamWeek(
      [
        { date: "2026-12-07", category: "pick_up" },
        { date: "2026-12-08", category: "pick_up" },
        { date: "2026-12-10", category: "meal" },
        { date: "2026-12-06", category: "meal" }, // last week
      ],
      today,
      40,
    );
    expect(t.done).toBe(3);
    expect(t.progress).toBeCloseTo(3 / 40);
    expect(t.byCategory).toEqual([
      { category: "pick_up", label: "Pick-up", count: 2 },
      { category: "meal", label: "Meal", count: 1 },
    ]);
    expect(t.streakWeeks).toBe(2);
  });

  it("counts goals hit in the last 8 full weeks, not this one", () => {
    const entries = [
      ...Array.from({ length: 2 }, () => ({ date: "2026-11-30", category: "meal" })), // last week: hit
      { date: "2026-11-23", category: "meal" }, // missed
      ...Array.from({ length: 2 }, () => ({ date: "2026-10-12", category: "meal" })), // 8 weeks back: hit
      ...Array.from({ length: 2 }, () => ({ date: "2026-10-05", category: "meal" })), // 9 weeks back: not counted
      ...Array.from({ length: 5 }, () => ({ date: "2026-12-08", category: "meal" })), // this week
    ];
    const t = teamWeek(entries, today, 2);
    expect(t.goalsHit).toBe(2);
    expect(t.progress).toBe(1);
  });

  it("words the goal plainly", () => {
    expect(goalLine(29, 40)).toBe("29 of 40 things done together");
  });
});
