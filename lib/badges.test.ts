import { describe, expect, it } from "vitest";
import { badgeViews, bestWeekend, longestWeekStreak, newlyEarned, type BadgeStats } from "./badges";

const base: BadgeStats = { doneDates: [], byCategory: {}, onTimeDropOffs: 0, expensesLogged: 0, itemsAdded: 0 };
const days = (n: number, date = "2026-12-08") => Array.from({ length: n }, () => date);

describe("badges", () => {
  it("shows progress like 87 of 100, capped at the target", () => {
    const v = badgeViews({ ...base, doneDates: days(87) });
    expect(v.find((b) => b.key === "century")).toMatchObject({ current: 87, target: 100, reached: false });
    expect(v.find((b) => b.key === "first_10")).toMatchObject({ current: 10, reached: true });
    expect(v.find((b) => b.key === "club_50")?.reached).toBe(true);
  });

  it("counts the longest streak ever, so a badge is not lost later", () => {
    expect(longestWeekStreak(["2026-01-05", "2026-01-12", "2026-01-19", "2026-03-02"])).toBe(3);
    expect(longestWeekStreak([])).toBe(0);
  });

  it("counts the busiest single weekend", () => {
    // Sat Dec 5 and Sun Dec 6 are one weekend; Sat Dec 12 is the next.
    expect(bestWeekend([...days(4, "2026-12-05"), ...days(5, "2026-12-06"), ...days(2, "2026-12-12"), "2026-12-07"])).toBe(9);
  });

  it("uses category, on-time, expense and calendar counts", () => {
    const v = badgeViews({ ...base, byCategory: { bedtime: 20, sick_day: 1 }, onTimeDropOffs: 10, expensesLogged: 3, itemsAdded: 10 });
    const reached = v.filter((b) => b.reached).map((b) => b.key);
    expect(reached).toEqual(["early_bird", "bedtime_boss", "sick_day_hero", "planner"]);
    expect(v.find((b) => b.key === "receipt_keeper")?.current).toBe(3);
  });

  it("only records badges that have no earned date yet", () => {
    const v = badgeViews({ ...base, doneDates: days(60) });
    expect(newlyEarned(v, new Set(["first_10"]))).toEqual(["club_50"]);
  });
});
