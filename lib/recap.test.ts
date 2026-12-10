import { describe, expect, it } from "vitest";
import { milestonesReached, nextMilestone, summarizeWeek, weekStreak } from "./recap";

describe("weekStreak", () => {
  // Thursday 10 December 2026; its week starts Monday 7 December.
  const today = "2026-12-10";

  it("counts consecutive weeks including this one", () => {
    expect(weekStreak(["2026-12-08", "2026-12-01", "2026-11-23", "2026-11-25"], today)).toBe(3);
  });

  it("does not drop mid-week before anything is done this week", () => {
    expect(weekStreak(["2026-12-06", "2026-11-29"], today)).toBe(2);
  });

  it("resets after a missed week", () => {
    expect(weekStreak(["2026-12-07", "2026-11-23"], today)).toBe(1);
    expect(weekStreak(["2026-11-23"], today)).toBe(0);
    expect(weekStreak([], today)).toBe(0);
  });

  it("treats Sunday as the end of the week", () => {
    // Sunday 6 December belongs to the week of Monday 30 November.
    expect(weekStreak(["2026-12-06"], "2026-12-07")).toBe(1);
    expect(weekStreak(["2026-12-06"], "2026-12-14")).toBe(0);
  });
});

describe("milestones", () => {
  it("lists reached ones and the next", () => {
    expect(milestonesReached(9)).toEqual([]);
    expect(milestonesReached(120)).toEqual([10, 50, 100]);
    expect(nextMilestone(120)).toBe(250);
    expect(nextMilestone(500)).toBeNull();
  });
});

describe("summarizeWeek", () => {
  const kids = new Map([
    ["a", "Mia"],
    ["b", "Leo"],
  ]);

  it("is empty and kind with nothing done", () => {
    expect(summarizeWeek([], kids)).toEqual({ total: 0, byCategory: [], highlights: [] });
  });

  it("totals by category and finds highlights", () => {
    const s = summarizeWeek(
      [
        { category: "pick_up", date: "2026-12-07", childIds: ["a"], planned: true },
        { category: "pick_up", date: "2026-12-08", childIds: ["a", "b"], planned: true },
        { category: "meal", date: "2026-12-08", childIds: ["b"], planned: false },
        { category: "pick_up", date: "2026-12-08", childIds: ["a"], planned: true },
      ],
      kids,
    );
    expect(s.total).toBe(4);
    expect(s.byCategory).toEqual([
      { category: "pick_up", label: "Pick-up", count: 3 },
      { category: "meal", label: "Meal", count: 1 },
    ]);
    expect(s.highlights).toContain("Tuesday was your fullest day, with 3 things.");
    expect(s.highlights).toContain("1 thing wasn't on the plan, and you handled it anyway.");
    expect(s.highlights).toContain("You looked after Leo and Mia.");
    expect(s.highlights).toContain("Pick-up came up most, 3 times.");
  });

  it("never uses words that rank or blame", () => {
    const s = summarizeWeek([{ category: "meal", date: "2026-12-07", childIds: ["a"], planned: true }], kids);
    for (const h of s.highlights) expect(h).not.toMatch(/more than|less than|winner|behind|score|%|!/i);
  });
});
