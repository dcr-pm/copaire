import { describe, expect, it } from "vitest";
import { matchScore, parseQuery, queryTerms, quickAnswer } from "./quick-answer";

const at = (iso: string) => new Date(iso);
const entries = [
  { id: 1, text: "Inhaler in school bag Mia Other", doneAt: at("2026-12-10T07:40:00Z") },
  { id: 2, text: "School pick-up Mia Pick-up", doneAt: at("2026-12-12T15:30:00Z") },
  { id: 3, text: "Packed the inhaler and snacks Leo Other", doneAt: at("2026-12-12T07:30:00Z") },
  { id: 4, text: "Dinner Meal", doneAt: at("2026-12-12T18:00:00Z") },
];

describe("quick answer", () => {
  it("keeps only the meaningful words", () => {
    expect(queryTerms("Did anyone pack the inhaler?")).toEqual(["pack", "inhaler"]);
    expect(queryTerms("who did it?")).toEqual([]);
  });

  it("matches word starts and simple endings", () => {
    expect(matchScore(["pack"], "Packed the bag")).toBe(1);
    expect(matchScore(["pick"], "School pick-up")).toBe(1);
    expect(matchScore(["inhaler"], "Snacks")).toBe(0);
  });

  it("answers with the best match first, then the newest", () => {
    expect(quickAnswer("did anyone pack the inhaler?", entries).map((e) => e.id)).toEqual([3, 1]);
    expect(quickAnswer("Mia", entries).map((e) => e.id)).toEqual([2, 1]);
  });

  it("returns nothing for an empty or meaningless question", () => {
    expect(quickAnswer("", entries)).toEqual([]);
    expect(quickAnswer("who did it", entries)).toEqual([]);
    expect(quickAnswer("swimming", entries)).toEqual([]);
  });

  it("cleans what was typed", () => {
    expect(parseQuery("  inhaler   today ")).toBe("inhaler today");
    expect(parseQuery(42)).toBe("");
    expect(parseQuery("x".repeat(200))).toHaveLength(100);
  });
});
