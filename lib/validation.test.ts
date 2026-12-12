import { describe, expect, it } from "vitest";
import { parseEmail, parseItem, parseName, parseQuickAdd, parseScope, parseSetup, parseSignInCode } from "./validation";

describe("parseEmail", () => {
  it("accepts and normalises an address", () => {
    expect(parseEmail("  Ana@Example.com ")).toEqual({ ok: true, value: "ana@example.com" });
  });
  it("rejects a non-address", () => {
    expect(parseEmail("ana").ok).toBe(false);
  });
});

describe("parseSetup", () => {
  const base = { timeZone: "America/Vancouver", displayName: " Ana ", children: ["Mia", " ", "Leo "], otherParentName: "" };
  it("cleans names and drops empty children", () => {
    expect(parseSetup(base)).toEqual({
      ok: true,
      value: { timeZone: "America/Vancouver", displayName: "Ana", children: ["Mia", "Leo"], otherParentName: null },
    });
  });
  it("needs a name and a child", () => {
    expect(parseSetup({ ...base, displayName: "" }).ok).toBe(false);
    expect(parseSetup({ ...base, children: ["", " "] }).ok).toBe(false);
  });
  it("falls back to Toronto for an unknown time zone", () => {
    const r = parseSetup({ ...base, timeZone: "Nowhere/Land" });
    expect(r.ok && r.value.timeZone).toBe("America/Toronto");
  });
  it("keeps the optional other parent", () => {
    const r = parseSetup({ ...base, otherParentName: "Sam" });
    expect(r.ok && r.value.otherParentName).toBe("Sam");
  });
});

describe("parseItem", () => {
  const ctx = { timeZone: "America/Toronto", childIds: ["c1", "c2"], memberIds: ["m1", "m2"] };
  const base = {
    category: "pick_up",
    title: "",
    childIds: ["c1"],
    date: "2026-12-01",
    time: "15:30",
    responsible: "m2",
    note: "",
  };
  it("builds a UTC start time from local date and time", () => {
    const r = parseItem(base, ctx);
    expect(r.ok && r.value.startsAt.toISOString()).toBe("2026-12-01T20:30:00.000Z");
    expect(r.ok && r.value.responsibleMemberId).toBe("m2");
  });
  it("allows unassigned", () => {
    const r = parseItem({ ...base, responsible: "none" }, ctx);
    expect(r.ok && r.value.responsibleMemberId).toBeNull();
  });
  it("rejects unknown categories, children and parents", () => {
    expect(parseItem({ ...base, category: "chores" }, ctx).ok).toBe(false);
    expect(parseItem({ ...base, childIds: ["other-family"] }, ctx).ok).toBe(false);
    expect(parseItem({ ...base, childIds: [] }, ctx).ok).toBe(false);
    expect(parseItem({ ...base, responsible: "stranger" }, ctx).ok).toBe(false);
  });
  it("needs a date and time", () => {
    expect(parseItem({ ...base, time: "" }, ctx).ok).toBe(false);
  });
  it("is a one-off item unless repeat days are ticked", () => {
    const r = parseItem(base, ctx);
    expect(r.ok && r.value.rule).toBeNull();
  });
  it("reads repeat days and an optional last date", () => {
    const r = parseItem({ ...base, repeatDays: ["WE", "MO", "nope"], repeatUntil: "2027-06-30" }, ctx);
    expect(r.ok && r.value.rule).toEqual({ days: ["WE", "MO"], until: "2027-06-30" });
    const open = parseItem({ ...base, repeatDays: ["FR"], repeatUntil: "" }, ctx);
    expect(open.ok && open.value.rule).toEqual({ days: ["FR"], until: null });
  });
  it("rejects a last repeat before the first", () => {
    expect(parseItem({ ...base, repeatDays: ["MO"], repeatUntil: "2026-11-30" }, ctx).ok).toBe(false);
    expect(parseItem({ ...base, repeatDays: ["MO"], repeatUntil: "2026-13-01" }, ctx).ok).toBe(false);
  });
});

describe("parseScope and parseName", () => {
  it("defaults to this one", () => {
    expect(parseScope("future")).toBe("future");
    expect(parseScope("everything")).toBe("one");
    expect(parseScope(null)).toBe("one");
  });
  it("cleans and limits names", () => {
    expect(parseName("  Mia  ", "child")).toEqual({ ok: true, value: "Mia" });
    expect(parseName(" ", "child").ok).toBe(false);
    expect(parseName("x".repeat(41), "child").ok).toBe(false);
    expect(parseName("x".repeat(45), "parent").ok).toBe(true);
  });
});

describe("parseQuickAdd", () => {
  it("needs a category and a child from the family", () => {
    expect(parseQuickAdd({ category: "meal", childIds: ["c1"], note: "" }, { childIds: ["c1"] })).toEqual({
      ok: true,
      value: { category: "meal", childIds: ["c1"], note: null },
    });
    expect(parseQuickAdd({ category: "meal", childIds: [], note: "" }, { childIds: ["c1"] }).ok).toBe(false);
    expect(parseQuickAdd({ category: "meal", childIds: ["x"], note: "" }, { childIds: ["c1"] }).ok).toBe(false);
  });
});

describe("parseSignInCode", () => {
  it("accepts a 6-digit code, ignoring spaces", () => {
    expect(parseSignInCode(" 123 456 ")).toEqual({ ok: true, value: "123456" });
  });
  it("rejects letters, short codes and empty input", () => {
    expect(parseSignInCode("12ab56").ok).toBe(false);
    expect(parseSignInCode("12345").ok).toBe(false);
    expect(parseSignInCode(null).ok).toBe(false);
  });
});
