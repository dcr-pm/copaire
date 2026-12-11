import "server-only";
import { formatDuration, totalMinutes } from "@/lib/care";
import { headToHead, seasonStartFrom, type H2HView } from "@/lib/h2h";
import { addDays, localDate, startOfWeek, zonedToUtc } from "@/lib/time";
import { getCareSessions } from "./care";
import { loadXpEntries } from "./game";
import type { Household, Member } from "./types";

/** Head-to-head for this week. Call only while both parents have friendly competition on. */
export async function getHeadToHead(household: Household, other: Member): Promise<H2HView & { week: string }> {
  const tz = household.family.timeZone;
  const week = startOfWeek(localDate(new Date(), tz));
  const from = zonedToUtc(week, "00:00", tz);
  const to = zonedToUtc(addDays(week, 7), "00:00", tz);
  const [me, them, care] = await Promise.all([
    loadXpEntries(household, household.me.id),
    loadXpEntries(household, other.id),
    getCareSessions(household, from, to, { person: null, child: null }),
  ]);
  const careFor = (id: string) => {
    const mine = care.filter((c) => c.memberId === id);
    return mine.length === 0 ? null : totalMinutes(mine, from, to);
  };
  const view = headToHead(
    {
      me,
      other: them,
      meCareMinutes: careFor(household.me.id),
      otherCareMinutes: careFor(other.id),
      timeZone: tz,
      lateWindowMinutes: household.family.lateWindowMinutes,
      demeritsOn: household.family.demeritsOn,
      week,
      seasonStart: seasonStartFrom(household.me.competitionSince, other.competitionSince, tz),
    },
    formatDuration,
  );
  return { ...view, week };
}
