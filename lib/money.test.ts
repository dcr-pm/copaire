import { describe, expect, it } from "vitest";
import { balance, balanceLine, formatMoney, parseAmount, splitLabel, type ExpenseRecord } from "./money";

const ME = "me";
const SAM = "sam";
const ex = (amountCents: number, paidBy: string, over: Partial<ExpenseRecord> = {}): ExpenseRecord => ({
  amountCents,
  paidBy,
  spentOn: "2026-12-05",
  splitMember: null,
  splitPercent: 50,
  ...over,
});

describe("balance", () => {
  const today = "2026-12-10";
  it("splits 50/50 by default", () => {
    expect(balance([ex(4500, ME), ex(2000, SAM)], [], ME, SAM, today)).toBe(2250 - 1000);
  });

  it("uses the split each expense was logged with", () => {
    // You pay 60%: Sam's share of your $100 is $40.
    expect(balance([ex(10000, ME, { splitMember: ME, splitPercent: 60 })], [], ME, SAM, today)).toBe(4000);
    // Same expense seen from Sam's side.
    expect(balance([ex(10000, ME, { splitMember: ME, splitPercent: 60 })], [], SAM, ME, today)).toBe(-4000);
    // Split stated for Sam at 40%: your share is 60%.
    expect(balance([ex(10000, SAM, { splitMember: SAM, splitPercent: 40 })], [], ME, SAM, today)).toBe(-6000);
  });

  it("starts again from zero after a settle-up for the full amount", () => {
    const owed = balance([ex(6700, ME)], [], ME, SAM, today);
    expect(owed).toBe(3350);
    expect(balance([ex(6700, ME)], [{ amountCents: 3350, from: SAM, to: ME, settledOn: today }], ME, SAM, today)).toBe(0);
  });

  it("leaves upcoming expenses out until their date", () => {
    expect(balance([ex(8500, ME, { spentOn: "2026-12-16" })], [], ME, SAM, today)).toBe(0);
  });
});

describe("words and amounts", () => {
  it("formats money and the balance plainly", () => {
    expect(formatMoney(3350, "CAD")).toBe("$33.50");
    expect(balanceLine(3350, "Sam", "CAD")).toBe("Sam owes you $33.50");
    expect(balanceLine(-1200, "Sam", "CAD")).toBe("You owe Sam $12.00");
    expect(balanceLine(0, "Sam", "CAD")).toBe("All square");
  });

  it("labels the split from your side", () => {
    expect(splitLabel({ memberId: null, percent: 50 }, ME, "Sam")).toBe("50/50");
    expect(splitLabel({ memberId: ME, percent: 60 }, ME, "Sam")).toBe("You 60 · Sam 40");
    expect(splitLabel({ memberId: SAM, percent: 60 }, ME, "Sam")).toBe("You 40 · Sam 60");
  });

  it("reads typed amounts", () => {
    expect(parseAmount("45")).toBe(4500);
    expect(parseAmount("$1,045.5")).toBe(104550);
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("12.345")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("100001")).toBeNull();
  });
});
