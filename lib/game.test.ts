import { describe, expect, it } from "vitest";
import { badges, gardenLevel, levelProgress, nextBadges, weeklyGoal, type GameEntry } from "./game";

const e = (date: string, minutes = 12 * 60, category = "meal", planned = true): GameEntry => ({ date, minutes, category, planned });
const byKey = (list: ReturnType<typeof badges>) => new Map(list.map((b) => [b.key, b]));

describe("gardenLevel", () => {
  it("starts as bare soil and grows with every flower", () => {
    expect(gardenLevel(0)).toMatchObject({ level: 0, name: "Bare soil", next: 1 });
    expect(gardenLevel(1)).toMatchObject({ level: 1, name: "First sprout", next: 10, nextName: "Seedling patch" });
    expect(gardenLevel(24)).toMatchObject({ name: "Seedling patch", from: 10, next: 25 });
    expect(gardenLevel(25).name).toBe("Flower bed");
  });

  it("tops out and stays full", () => {
    const top = gardenLevel(5000);
    expect(top.next).toBeNull();
    expect(levelProgress(top)).toBe(1);
  });

  it("measures progress through a level", () => {
    expect(levelProgress(gardenLevel(10))).toBe(0);
    expect(levelProgress(gardenLevel(17))).toBeCloseTo(0.4667, 3);
  });
});

describe("badges", () => {
  it("earns nothing with no entries, and shows how close each one is", () => {
    const list = badges([]);
    expect(list.every((b) => b.earnedOn === null)).toBe(true);
    expect(byKey(list).get("ten")).toMatchObject({ have: 0, need: 10 });
  });

  it("records the day each badge was earned", () => {
    const list = byKey(badges([e("2026-12-02", 7 * 60), e("2026-12-01"), e("2026-12-03", 21 * 60)]));
    expect(list.get("first")?.earnedOn).toBe("2026-12-01");
    expect(list.get("early")?.earnedOn).toBe("2026-12-02");
    expect(list.get("late")?.earnedOn).toBe("2026-12-03");
    expect(list.get("ten")?.earnedOn).toBeNull();
    expect(list.get("ten")?.have).toBe(3);
  });

  it("counts a full day, unplanned help and different kinds of thing", () => {
    const day = Array.from({ length: 5 }, (_, i) => e("2026-12-08", 9 * 60 + i, ["meal", "bedtime", "pick_up", "homework", "meal"][i], i > 0));
    const list = byKey(badges(day));
    expect(list.get("full")?.earnedOn).toBe("2026-12-08");
    expect(list.get("kinds")?.earnedOn).toBe("2026-12-08");
    expect(list.get("extra")?.have).toBe(1);
  });

  it("needs seven days in a row for Every day, and a gap starts over", () => {
    const six = ["01", "02", "03", "04", "05", "06"].map((d) => e(`2026-12-${d}`));
    expect(byKey(badges(six)).get("run")?.earnedOn).toBeNull();
    expect(byKey(badges([...six, e("2026-12-08")])).get("run")?.have).toBe(6);
    expect(byKey(badges([...six, e("2026-12-07")])).get("run")?.earnedOn).toBe("2026-12-07");
  });

  it("counts weeks in a row for Steady month", () => {
    const weeks = ["2026-11-10", "2026-11-17", "2026-11-24", "2026-12-01"].map((d) => e(d));
    expect(byKey(badges(weeks)).get("month")?.earnedOn).toBe("2026-12-01");
    expect(byKey(badges(weeks.filter((_, i) => i !== 2))).get("month")?.have).toBe(2);
  });

  it("suggests the closest badges next", () => {
    const list = badges(Array.from({ length: 8 }, (_, i) => e("2026-12-08", 9 * 60 + i)));
    const next = nextBadges(list, 2).map((b) => b.key);
    expect(next[0]).toBe("ten");
    expect(next).not.toContain("first");
  });
});

describe("weeklyGoal", () => {
  // Thursday 10 December 2026; the week started Monday 7 December.
  const today = "2026-12-10";

  it("starts at three days", () => {
    expect(weeklyGoal([], today)).toEqual({ target: 3, days: 0, reached: false });
  });

  it("asks for one more day than last week, up to every day", () => {
    const lastWeek = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"];
    expect(weeklyGoal(lastWeek, today).target).toBe(5);
    expect(weeklyGoal(["2026-11-30"], today).target).toBe(3);
    const full = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
    expect(weeklyGoal(full, today).target).toBe(7);
  });

  it("counts days this week, not things, and is reached at the target", () => {
    const g = weeklyGoal(["2026-12-07", "2026-12-07", "2026-12-08", "2026-12-10"], today);
    expect(g).toEqual({ target: 3, days: 3, reached: true });
  });
});
