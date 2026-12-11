import { describe, expect, it } from "vitest";
import { awardWho, demeritTitle, H2H_BANNED, headToHead, leaderLine, recordLine, seasonRecord, seasonStartFrom, weekPoints, type H2HInput } from "./h2h";
import type { XpEntry } from "./xp";

const TZ = "America/Toronto";
const at = (s: string) => new Date(s);
const planned = (start: string, done: string, category = "pick_up"): XpEntry => ({ scheduledFor: at(start), doneAt: at(done), category });
const quick = (done: string, category = "meal"): XpEntry => ({ scheduledFor: null, doneAt: at(done), category });

const base = (over: Partial<H2HInput> = {}): H2HInput => ({
  me: [],
  other: [],
  meCareMinutes: null,
  otherCareMinutes: null,
  timeZone: TZ,
  lateWindowMinutes: 10,
  demeritsOn: true,
  week: "2026-12-07",
  seasonStart: null,
  ...over,
});

describe("head-to-head points", () => {
  it("is XP for the week minus 5 for each late timed item", () => {
    const entries = [
      planned("2026-12-08T20:30:00Z", "2026-12-08T20:35:00Z"), // on time: 15
      planned("2026-12-09T20:30:00Z", "2026-12-09T20:48:00Z"), // late: 10, demerit 5
    ];
    expect(weekPoints(entries, "2026-12-07", base())).toBe(20);
    expect(weekPoints(entries, "2026-12-07", base({ demeritsOn: false }))).toBe(25);
  });

  it("leaves weeks before the season out of the record", () => {
    const i = base({
      me: [quick("2026-11-24T15:00:00Z"), quick("2026-11-25T15:00:00Z"), quick("2026-12-01T15:00:00Z")],
      other: [quick("2026-11-24T15:00:00Z"), quick("2026-12-01T15:00:00Z"), quick("2026-12-02T15:00:00Z")],
      seasonStart: "2026-11-30",
    });
    // Week of Nov 23 (you led) is before the season; week of Nov 30 the other parent led.
    expect(seasonRecord(i)).toEqual({ won: 0, lost: 1, tied: 0 });
    expect(seasonRecord({ ...i, seasonStart: null })).toEqual({ won: 0, lost: 0, tied: 0 });
  });

  it("starts the season the week after the later switch-on", () => {
    expect(seasonStartFrom(at("2026-12-02T15:00:00Z"), at("2026-12-09T15:00:00Z"), TZ)).toBe("2026-12-14");
    expect(seasonStartFrom(null, at("2026-12-09T15:00:00Z"), TZ)).toBeNull();
  });
});

describe("weekly awards and stats", () => {
  it("gives a tied award to both, and shows care time only when both use the timer", () => {
    const i = base({
      me: [quick("2026-12-12T15:00:00Z", "bedtime")], // Saturday
      other: [quick("2026-12-13T15:00:00Z", "bedtime")], // Sunday
    });
    const v = headToHead(i, (m) => `${m} min`);
    expect(v.awards.find((a) => a.key === "bedtime")?.winners).toEqual(["me", "other"]);
    expect(v.awards.find((a) => a.key === "weekend")?.winners).toEqual(["me", "other"]);
    expect(v.awards.find((a) => a.key === "care")).toBeUndefined();
    expect(v.stats.map((s) => s.label)).toEqual(["Points", "Things done", "On time"]);
    const withCare = headToHead({ ...i, meCareMinutes: 90, otherCareMinutes: 30 }, (m) => `${m} min`);
    expect(withCare.stats.map((s) => s.label)).toContain("Care time");
    expect(withCare.awards.find((a) => a.key === "care")?.winners).toEqual(["me"]);
  });

  it("needs 5 planned items for on-time ace", () => {
    const four = Array.from({ length: 4 }, (_, d) => planned(`2026-12-0${8 + (d % 2)}T20:30:00Z`, `2026-12-0${8 + (d % 2)}T20:31:00Z`));
    const v = headToHead(base({ me: four }), String);
    expect(v.awards.find((a) => a.key === "on_time")?.winners).toEqual([]);
  });

  it("lists demerits only while demerits are on", () => {
    const late = [planned("2026-12-08T20:30:00Z", "2026-12-08T20:48:00Z")];
    expect(headToHead(base({ other: late }), String).demerits).toHaveLength(1);
    expect(headToHead(base({ other: late, demeritsOn: false }), String).demerits).toHaveLength(0);
  });
});

describe("head-to-head words stay warm and factual (H2H-6)", () => {
  it("uses only allowed words", () => {
    const lines = [
      leaderLine("me", "Sam"),
      leaderLine("other", "Sam"),
      leaderLine("tie", "Sam"),
      recordLine({ won: 4, lost: 3, tied: 1 }, "Sam"),
      demeritTitle({ side: "other", category: "pick_up", doneAt: at("2026-12-08T20:48:00Z"), scheduledFor: at("2026-12-08T20:30:00Z"), minutesLate: 18 }, "Sam"),
      awardWho(["me"], "Sam"),
      awardWho(["me", "other"], "Sam"),
      awardWho([], "Sam"),
      ...headToHead(base(), String).awards.flatMap((a) => [a.title, a.detail]),
    ];
    expect(lines).toContain("You lead");
    expect(lines).toContain("Late pick-up · Sam");
    for (const l of lines) expect(l).not.toMatch(H2H_BANNED);
  });
});
