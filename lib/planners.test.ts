import { describe, expect, it } from "vitest";
import { buildPlan, careDay, parsePlanInput } from "./planners";

const names = { aName: "Ana", bName: "Sam" };

describe("planners", () => {
  it("splits a holiday with a handover in the middle", () => {
    const plan = buildPlan({ kind: "holiday", name: "Christmas", ...names, start: "2026-12-20", end: "2027-01-03", handover: "2026-12-27", time: "10:00" });
    expect(plan.items.map((i) => [i.date, i.title, i.who])).toEqual([
      ["2026-12-19", "Pack bags for Christmas", "a"],
      ["2026-12-20", "Christmas starts with Ana", "a"],
      ["2026-12-27", "Christmas handover to Sam", "a"],
      ["2027-01-03", "Christmas ends: back to the usual plan", "b"],
    ]);
  });

  it("lines up back to school around the first day", () => {
    const plan = buildPlan({ kind: "school", name: "", ...names, start: "2027-09-02", end: "2027-09-02", time: "08:30", pickUpTime: "15:00" });
    expect(plan.title).toBe("Back to school");
    expect(plan.items.map((i) => i.date)).toEqual(["2027-08-26", "2027-08-30", "2027-09-01", "2027-09-02", "2027-09-02"]);
    expect(plan.items.at(-1)).toMatchObject({ time: "15:00", category: "pick_up" });
  });

  it("alternates summer handoffs every two weeks", () => {
    const plan = buildPlan({ kind: "summer", name: "", ...names, start: "2027-07-01", end: "2027-08-26", every: 2, time: "17:00" });
    expect(plan.items.map((i) => [i.date, i.title])).toEqual([
      ["2027-07-01", "Summer starts with Ana"],
      ["2027-07-15", "Summer handoff to Sam"],
      ["2027-07-29", "Summer handoff to Ana"],
      ["2027-08-12", "Summer handoff to Sam"],
      ["2027-08-26", "Summer ends: back to the usual plan"],
    ]);
    expect(plan.items.at(-1)?.who).toBe("b");
  });

  it("follows care patterns", () => {
    const week = (p: "weeks" | "223" | "weekends", w: number) => Array.from({ length: 7 }, (_, d) => careDay(p, w * 7 + d)).join("");
    expect(week("weeks", 0) + week("weeks", 1)).toBe("aaaaaaabbbbbbb");
    expect(week("223", 0) + week("223", 1)).toBe("aabbaaabbaabbb");
    expect(week("weekends", 0) + week("weekends", 1)).toBe("aaaaaaaaaaabbb");
  });

  it("makes a handover item each time the children change homes", () => {
    const plan = buildPlan({ kind: "care", name: "", ...names, start: "2027-01-04", end: "2027-01-31", pattern: "weeks", time: "18:00" });
    expect(plan.items.map((i) => [i.date, i.title, i.who])).toEqual([
      ["2027-01-11", "Handover to Sam", "a"],
      ["2027-01-18", "Handover to Ana", "b"],
      ["2027-01-25", "Handover to Sam", "a"],
    ]);
  });

  it("checks the form", () => {
    expect(parsePlanInput({ kind: "nope" }, names).ok).toBe(false);
    expect(parsePlanInput({ kind: "holiday", start: "2026-12-20", end: "2026-12-19" }, names)).toEqual({
      ok: false,
      error: "The end date needs to be after the start date.",
    });
    expect(parsePlanInput({ kind: "holiday", start: "2026-12-20", end: "2027-01-03", handover: "2027-02-01" }, names).ok).toBe(false);
    const ok = parsePlanInput({ kind: "care", start: "2027-01-04", end: "2027-03-01", pattern: "223", time: "18:00" }, names);
    expect(ok).toMatchObject({ ok: true, value: { pattern: "223", aName: "Ana" } });
    expect(parsePlanInput({ kind: "school", start: "2027-09-02", time: "8:30" }, names).ok).toBe(false);
  });
});
