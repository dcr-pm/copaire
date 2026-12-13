import { describe, expect, it } from "vitest";
import { buildCalendar, foldLine, icsDate, icsFileName, icsText } from "./ics";

describe("calendar files", () => {
  it("escapes text and formats dates", () => {
    expect(icsText("Pick-up, then tea; bring\nboots")).toBe("Pick-up\\, then tea\\; bring\\nboots");
    expect(icsDate(new Date("2026-12-27T10:00:00.000Z"))).toBe("20261227T100000Z");
  });

  it("folds long lines", () => {
    const folded = foldLine("SUMMARY:" + "x".repeat(100));
    expect(folded.split("\r\n ").every((l, i) => l.length <= (i === 0 ? 75 : 74))).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe("SUMMARY:" + "x".repeat(100));
  });

  it("builds a calendar with one event per item", () => {
    const ics = buildCalendar(
      "Christmas",
      [{ uid: "abc", title: "Christmas handover to Sam", start: new Date("2026-12-27T10:00:00Z"), description: "With Mia" }],
      new Date("2026-12-01T00:00:00Z"),
    );
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("UID:abc@copaire\r\n");
    expect(ics).toContain("DTSTART:20261227T100000Z\r\nDTEND:20261227T103000Z\r\n");
    expect(ics).toContain("SUMMARY:Christmas handover to Sam\r\n");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("makes a safe file name", () => {
    expect(icsFileName("Christmas holidays 2026!")).toBe("christmas-holidays-2026.ics");
    expect(icsFileName("***")).toBe("plan.ics");
  });
});
