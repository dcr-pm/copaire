import { describe, expect, it } from "vitest";
import { competitionState, type CompetitionMember } from "./game-state";

const m = (over: Partial<CompetitionMember>): CompetitionMember => ({
  id: "x",
  displayName: "X",
  isMe: false,
  isPlaceholder: false,
  competitionOptIn: false,
  ...over,
});

describe("head-to-head shows only while both parents have it on", () => {
  it("is off for one parent alone", () => {
    expect(competitionState([m({ isMe: true, competitionOptIn: true })]).headToHead).toBe(false);
  });
  it("is off while the other parent is a placeholder, even if somehow switched on", () => {
    const s = competitionState([m({ isMe: true, competitionOptIn: true }), m({ isPlaceholder: true, competitionOptIn: true })]);
    expect(s.headToHead).toBe(false);
  });
  it("is off when either parent has it off", () => {
    expect(competitionState([m({ isMe: true, competitionOptIn: true }), m({ competitionOptIn: false })]).headToHead).toBe(false);
    expect(competitionState([m({ isMe: true, competitionOptIn: false }), m({ competitionOptIn: true })]).headToHead).toBe(false);
  });
  it("is on when both real parents have it on", () => {
    expect(competitionState([m({ isMe: true, competitionOptIn: true }), m({ competitionOptIn: true })]).headToHead).toBe(true);
  });
});
