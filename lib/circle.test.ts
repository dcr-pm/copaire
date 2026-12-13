import { describe, expect, it } from "vitest";
import {
  challengeProgress,
  circleStreak,
  drawingPrompt,
  parseChallenge,
  parseDrawing,
  parseInvite,
  parsePost,
  postTimeLabel,
  strokePath,
} from "./circle";

describe("circleStreak", () => {
  it("counts days in a row ending today", () => {
    expect(circleStreak(["2026-12-11", "2026-12-12", "2026-12-13"], "2026-12-13")).toBe(3);
  });
  it("keeps yesterday's streak alive before anyone acts today", () => {
    expect(circleStreak(["2026-12-11", "2026-12-12"], "2026-12-13")).toBe(2);
  });
  it("resets to 0 after a missed day", () => {
    expect(circleStreak(["2026-12-10", "2026-12-11"], "2026-12-13")).toBe(0);
    expect(circleStreak([], "2026-12-13")).toBe(0);
  });
  it("ignores repeats and works across months", () => {
    expect(circleStreak(["2026-11-30", "2026-12-01", "2026-12-01"], "2026-12-01")).toBe(2);
  });
});

describe("drawingPrompt", () => {
  it("is the same all day and changes the next day", () => {
    expect(drawingPrompt("2026-12-13")).toBe(drawingPrompt("2026-12-13"));
    expect(drawingPrompt("2026-12-13")).not.toBe(drawingPrompt("2026-12-14"));
    expect(drawingPrompt("2025-06-01")).toMatch(/^Draw /);
  });
});

describe("challengeProgress", () => {
  it("counts distinct days, by anyone", () => {
    expect(challengeProgress(["2026-12-07", "2026-12-07", "2026-12-08"], 3)).toEqual({ days: 2, target: 3, done: false });
    expect(challengeProgress(["2026-12-07", "2026-12-08", "2026-12-09"], 3).done).toBe(true);
  });
});

describe("parseDrawing", () => {
  const stroke = { c: "#2b2b2b", s: 8, p: [10, 10, 20.4, 30] };
  it("accepts strokes and rounds and clamps points", () => {
    const r = parseDrawing(JSON.stringify([{ ...stroke, p: [10, 10, 999, -5] }]));
    expect(r).toEqual({ ok: true, value: [{ c: "#2b2b2b", s: 8, p: [10, 10, 300, 0] }] });
  });
  it("rejects empty, unknown colours, odd sizes and junk", () => {
    expect(parseDrawing("[]").ok).toBe(false);
    expect(parseDrawing("not json").ok).toBe(false);
    expect(parseDrawing([{ ...stroke, c: "url(#x)" }]).ok).toBe(false);
    expect(parseDrawing([{ ...stroke, s: 5 }]).ok).toBe(false);
    expect(parseDrawing([{ ...stroke, p: [1, 2, 3] }]).ok).toBe(false);
    expect(parseDrawing([{ ...stroke, p: [1, "2"] }]).ok).toBe(false);
  });
  it("rejects drawings that are too big", () => {
    const big = Array.from({ length: 301 }, () => stroke);
    expect(parseDrawing(big).ok).toBe(false);
  });
});

describe("strokePath", () => {
  it("draws lines and turns a tap into a dot", () => {
    expect(strokePath([1, 2, 3, 4])).toBe("M1 2L3 4");
    expect(strokePath([5, 5])).toBe("M5 5l0 0.1");
  });
});

describe("form checks", () => {
  it("checks posts", () => {
    expect(parsePost("  Hello  there ")).toEqual({ ok: true, value: "Hello there" });
    expect(parsePost("   ").ok).toBe(false);
    expect(parsePost("x".repeat(501)).ok).toBe(false);
  });
  it("checks invites", () => {
    expect(parseInvite({ name: "Grandma Jo", kind: "grandparent" })).toEqual({
      ok: true,
      value: { label: "Grandma Jo", kind: "grandparent" },
    });
    expect(parseInvite({ name: "Jo", kind: "parent" }).ok).toBe(false);
    expect(parseInvite({ name: "", kind: "sitter" }).ok).toBe(false);
  });
  it("checks challenges", () => {
    expect(parseChallenge({ title: "Screen-free dinner", days: "3" })).toEqual({
      ok: true,
      value: { title: "Screen-free dinner", days: 3 },
    });
    expect(parseChallenge({ title: "x", days: "9" }).ok).toBe(false);
    expect(parseChallenge({ title: " ", days: "2" }).ok).toBe(false);
  });
});

describe("postTimeLabel", () => {
  const tz = "America/Toronto";
  const now = new Date("2026-12-13T20:00:00Z"); // 3 p.m. in Toronto
  it("shows the time today, then yesterday, then the date", () => {
    expect(postTimeLabel(new Date("2026-12-13T18:30:00Z"), now, tz)).toMatch(/^1:30/);
    expect(postTimeLabel(new Date("2026-12-12T18:30:00Z"), now, tz)).toMatch(/^Yesterday, 1:30/);
    expect(postTimeLabel(new Date("2026-12-04T18:30:00Z"), now, tz)).toMatch(/^Dec 4, 1:30/);
  });
});
