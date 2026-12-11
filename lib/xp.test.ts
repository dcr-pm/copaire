import { describe, expect, it } from "vitest";
import { entryXp, isLate, isOnTime, levelFor, levelName, levelThreshold, minutesLate, totalXp, xpByWeek, type XpEntry } from "./xp";

const TZ = "America/Toronto";
const at = (iso: string) => new Date(iso);
const planned = (start: string, done: string, category = "pick_up"): XpEntry => ({
  scheduledFor: at(start),
  doneAt: at(done),
  category,
});
const quick = (done: string, category = "meal"): XpEntry => ({ scheduledFor: null, doneAt: at(done), category });

describe("entry XP", () => {
  it("gives 15 for a planned item done on time, 10 when late, 5 for a quick-add", () => {
    expect(entryXp(planned("2026-12-08T20:30:00Z", "2026-12-08T20:35:00Z"), 10)).toBe(15);
    expect(entryXp(planned("2026-12-08T20:30:00Z", "2026-12-08T20:41:00Z"), 10)).toBe(10);
    expect(entryXp(quick("2026-12-08T20:30:00Z"), 10)).toBe(5);
  });

  it("counts done before the start as on time, and the window edge as on time", () => {
    expect(isOnTime(planned("2026-12-08T20:30:00Z", "2026-12-08T19:00:00Z"), 10)).toBe(true);
    expect(isOnTime(planned("2026-12-08T20:30:00Z", "2026-12-08T20:40:00Z"), 10)).toBe(true);
    expect(isOnTime(planned("2026-12-08T20:30:00Z", "2026-12-08T20:40:01Z"), 10)).toBe(false);
    expect(isOnTime(planned("2026-12-08T20:30:00Z", "2026-12-08T20:40:01Z"), 15)).toBe(true);
  });

  it("only counts timed categories as late, and never quick-adds", () => {
    expect(isLate(planned("2026-12-08T20:30:00Z", "2026-12-08T20:48:00Z"), 10)).toBe(true);
    expect(isLate(planned("2026-12-08T20:30:00Z", "2026-12-08T20:48:00Z", "meal"), 10)).toBe(false);
    expect(isLate(quick("2026-12-08T20:48:00Z", "pick_up"), 10)).toBe(false);
    expect(minutesLate(planned("2026-12-08T20:30:00Z", "2026-12-08T20:48:30Z"))).toBe(18);
  });
});

describe("weekly XP and the streak bonus", () => {
  it("adds 25 to each week that follows a week with something done", () => {
    const entries = [
      quick("2026-11-24T15:00:00Z"), // week of Nov 23
      quick("2026-12-01T15:00:00Z"), // week of Nov 30: keeps the streak
      quick("2026-12-02T15:00:00Z"),
      quick("2026-12-15T15:00:00Z"), // week of Dec 14: gap before it
    ];
    const weeks = xpByWeek(entries, TZ, 10);
    expect(Object.fromEntries(weeks)).toEqual({ "2026-11-23": 5, "2026-11-30": 35, "2026-12-14": 5 });
    expect(totalXp(entries, TZ, 10)).toBe(45);
  });

  it("uses the family's time zone for the week", () => {
    // Sunday 11:30 pm in Toronto is Monday in UTC.
    const weeks = xpByWeek([quick("2026-12-07T04:30:00Z")], TZ, 10);
    expect([...weeks.keys()]).toEqual(["2026-11-30"]);
  });

  it("takes XP away when an entry is removed", () => {
    const entries = [planned("2026-12-08T20:30:00Z", "2026-12-08T20:31:00Z"), quick("2026-12-08T22:00:00Z")];
    expect(totalXp(entries, TZ, 10)).toBe(20);
    expect(totalXp(entries.slice(1), TZ, 10)).toBe(5);
  });
});

describe("levels", () => {
  it("follows the thresholds, then every 1,000", () => {
    expect([1, 2, 3, 7, 8, 10, 11, 12].map(levelThreshold)).toEqual([0, 50, 150, 1000, 1500, 2750, 3750, 4750]);
  });

  it("works out level, name and XP to the next level", () => {
    expect(levelFor(0)).toMatchObject({ level: 1, name: "Just starting", toNext: 50, progress: 0 });
    expect(levelFor(49).level).toBe(1);
    expect(levelFor(50).level).toBe(2);
    expect(levelFor(1240)).toMatchObject({ level: 7, name: "Steady hands", next: 1500, nextName: "Rock solid", toNext: 260 });
    expect(levelFor(4000)).toMatchObject({ level: 11, name: "Keystone 2" });
  });

  it("names every level", () => {
    expect(levelName(8)).toBe("Rock solid");
    expect(levelName(10)).toBe("Keystone");
    expect(levelName(13)).toBe("Keystone 4");
  });
});
