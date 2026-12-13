import { describe, expect, it } from "vitest";
import { jarLine, nextTarget, parseReward, parseRewardTitle, progressTo, tierCost, TOP_PRIZE } from "./rewards";

describe("rewards", () => {
  it("prices each tier, with the top prize the biggest goal", () => {
    expect(tierCost("small")).toBe(10);
    expect(tierCost("medium")).toBe(30);
    expect(tierCost("big")).toBe(75);
    expect(tierCost("anything")).toBe(TOP_PRIZE.cost);
    expect(TOP_PRIZE.cost).toBeGreaterThan(tierCost("big"));
  });

  it("finds the next thing to aim for", () => {
    expect(nextTarget(0)).toEqual({ tier: "small", cost: 10, need: 10 });
    expect(nextTarget(12)).toEqual({ tier: "medium", cost: 30, need: 18 });
    expect(nextTarget(100)).toEqual({ tier: "anything", cost: 250, need: 150 });
    expect(nextTarget(250)).toBeNull();
  });

  it("keeps progress between 0 and 1", () => {
    expect(progressTo(-5, 10)).toBe(0);
    expect(progressTo(5, 10)).toBe(0.5);
    expect(progressTo(50, 10)).toBe(1);
  });

  it("writes a kind jar line", () => {
    expect(jarLine(0)).toMatch(/adds a flower/);
    expect(jarLine(9)).toBe("1 more flower to a small treat.");
    expect(jarLine(20)).toBe("10 more flowers to a bigger treat.");
    expect(jarLine(200)).toBe("50 more flowers to the top prize.");
    expect(jarLine(300)).toMatch(/anything you like/);
    expect(jarLine(9)).not.toMatch(/!/);
  });

  it("checks titles and tiers", () => {
    expect(parseRewardTitle("  A   spa day ")).toEqual({ ok: true, value: "A spa day" });
    expect(parseRewardTitle("").ok).toBe(false);
    expect(parseRewardTitle("x".repeat(61)).ok).toBe(false);
    expect(parseReward({ title: "Golf", tier: "big" })).toEqual({ ok: true, value: { title: "Golf", tier: "big" } });
    expect(parseReward({ title: "Golf", tier: "anything" }).ok).toBe(false);
  });
});
