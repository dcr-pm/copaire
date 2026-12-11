/**
 * Head-to-head (H2H-3 to H2H-6, AWD-1, DEM-1 to DEM-4). Pure functions.
 * Shown only while both parents have friendly competition on. Nothing here is
 * stored, and none of it appears in the effort log, CSV, print view, recap or Family week.
 */
import { categoryLabel } from "./categories";
import { addDays, localDate, startOfWeek, weekdayIndex } from "./time";
import { isLate, isOnTime, minutesLate, xpByWeek, type XpEntry } from "./xp";

export const DEMERIT_POINTS = 5;
export const ON_TIME_ACE_MIN = 5;

export type Side = "me" | "other";

export type H2HInput = {
  me: XpEntry[];
  other: XpEntry[];
  /** Finished care minutes this week, or null when that parent has not used the timer this week. */
  meCareMinutes: number | null;
  otherCareMinutes: number | null;
  timeZone: string;
  lateWindowMinutes: number;
  demeritsOn: boolean;
  /** Monday of the current week. */
  week: string;
  /** Monday of the first full week both parents had it on, or null. */
  seasonStart: string | null;
};

export type Demerit = { side: Side; doneAt: Date; scheduledFor: Date; category: string; minutesLate: number };

export type WeekScore = { me: number; other: number };

function inWeek(entries: XpEntry[], week: string, tz: string): XpEntry[] {
  return entries.filter((e) => startOfWeek(localDate(e.doneAt, tz)) === week);
}

export function demeritsFor(entries: XpEntry[], side: Side, lateWindowMinutes: number): Demerit[] {
  return entries
    .filter((e) => isLate(e, lateWindowMinutes))
    .map((e) => ({ side, doneAt: e.doneAt, scheduledFor: e.scheduledFor!, category: e.category, minutesLate: minutesLate(e) }));
}

/** Points for one week = XP earned that week minus demerits (H2H-3). */
export function weekPoints(all: XpEntry[], week: string, i: Pick<H2HInput, "timeZone" | "lateWindowMinutes" | "demeritsOn">): number {
  const xp = xpByWeek(all, i.timeZone, i.lateWindowMinutes).get(week) ?? 0;
  if (!i.demeritsOn) return xp;
  const late = demeritsFor(inWeek(all, week, i.timeZone), "me", i.lateWindowMinutes).length;
  return xp - late * DEMERIT_POINTS;
}

/** Weeks won, lost and tied from your side, over full weeks in the season (H2H-5). */
export function seasonRecord(i: H2HInput): { won: number; lost: number; tied: number } {
  const rec = { won: 0, lost: 0, tied: 0 };
  if (!i.seasonStart) return rec;
  for (let w = i.seasonStart; w < i.week; w = addDays(w, 7)) {
    const a = weekPoints(i.me, w, i);
    const b = weekPoints(i.other, w, i);
    if (a > b) rec.won += 1;
    else if (b > a) rec.lost += 1;
    else rec.tied += 1;
  }
  return rec;
}

export type Award = { key: string; title: string; winners: Side[]; detail: string };

function best(me: number, other: number): Side[] {
  if (me === 0 && other === 0) return [];
  if (me === other) return ["me", "other"];
  return me > other ? ["me"] : ["other"];
}

const isWeekend = (e: XpEntry, tz: string) => weekdayIndex(localDate(e.doneAt, tz)) >= 5;

/** Weekly awards for the current week. A tie gives the award to both (AWD-1). */
export function weeklyAwards(i: H2HInput): Award[] {
  const me = inWeek(i.me, i.week, i.timeZone);
  const other = inWeek(i.other, i.week, i.timeZone);
  const awards: Award[] = [];

  if (i.meCareMinutes !== null && i.otherCareMinutes !== null) {
    awards.push({
      key: "care",
      title: "Most care time",
      winners: best(Math.round(i.meCareMinutes), Math.round(i.otherCareMinutes)),
      detail: "Time on the care timer",
    });
  }
  const rate = (list: XpEntry[]) => {
    const planned = list.filter((e) => e.scheduledFor);
    return planned.length >= ON_TIME_ACE_MIN ? planned.filter((e) => isOnTime(e, i.lateWindowMinutes)).length / planned.length : 0;
  };
  awards.push({ key: "on_time", title: "On-time ace", winners: best(rate(me), rate(other)), detail: `Best on-time rate, ${ON_TIME_ACE_MIN} or more items` });
  const count = (list: XpEntry[], f: (e: XpEntry) => boolean) => list.filter(f).length;
  awards.push({
    key: "bedtime",
    title: "Bedtime boss",
    winners: best(count(me, (e) => e.category === "bedtime"), count(other, (e) => e.category === "bedtime")),
    detail: "Most bedtimes",
  });
  awards.push({
    key: "weekend",
    title: "Weekend warrior",
    winners: best(count(me, (e) => isWeekend(e, i.timeZone)), count(other, (e) => isWeekend(e, i.timeZone))),
    detail: "Most things on Saturday and Sunday",
  });
  return awards;
}

export type H2HStat = { label: string; me: string; other: string; meValue: number; otherValue: number };

export type H2HView = {
  points: WeekScore;
  leader: Side | "tie";
  record: { won: number; lost: number; tied: number };
  stats: H2HStat[];
  awards: Award[];
  demerits: Demerit[];
};

export function headToHead(i: H2HInput, formatCare: (minutes: number) => string): H2HView {
  const me = inWeek(i.me, i.week, i.timeZone);
  const other = inWeek(i.other, i.week, i.timeZone);
  const points = { me: weekPoints(i.me, i.week, i), other: weekPoints(i.other, i.week, i) };
  const planned = (list: XpEntry[]) => list.filter((e) => e.scheduledFor);
  const onTime = (list: XpEntry[]) => planned(list).filter((e) => isOnTime(e, i.lateWindowMinutes)).length;

  const stats: H2HStat[] = [
    { label: "Points", me: String(points.me), other: String(points.other), meValue: points.me, otherValue: points.other },
    { label: "Things done", me: String(me.length), other: String(other.length), meValue: me.length, otherValue: other.length },
  ];
  if (i.meCareMinutes !== null && i.otherCareMinutes !== null) {
    stats.push({
      label: "Care time",
      me: formatCare(i.meCareMinutes),
      other: formatCare(i.otherCareMinutes),
      meValue: i.meCareMinutes,
      otherValue: i.otherCareMinutes,
    });
  }
  stats.push({
    label: "On time",
    me: `${onTime(me)} of ${planned(me).length}`,
    other: `${onTime(other)} of ${planned(other).length}`,
    meValue: onTime(me),
    otherValue: onTime(other),
  });

  return {
    points,
    leader: points.me === points.other ? "tie" : points.me > points.other ? "me" : "other",
    record: seasonRecord(i),
    stats,
    awards: weeklyAwards(i),
    demerits: i.demeritsOn
      ? [...demeritsFor(me, "me", i.lateWindowMinutes), ...demeritsFor(other, "other", i.lateWindowMinutes)].sort(
          (a, b) => b.doneAt.getTime() - a.doneAt.getTime(),
        )
      : [],
  };
}

/** The first full week after both parents switched it on. */
export function seasonStartFrom(meSince: Date | null, otherSince: Date | null, timeZone: string): string | null {
  if (!meSince || !otherSince) return null;
  const later = meSince > otherSince ? meSince : otherSince;
  return addDays(startOfWeek(localDate(later, timeZone)), 7);
}

// ---------------------------------------------------------------- words (H2H-6)

export function leaderLine(leader: Side | "tie", otherName: string): string {
  return leader === "tie" ? "Tied" : leader === "me" ? "You lead" : `${otherName} leads`;
}

export function recordLine(r: { won: number; lost: number; tied: number }, otherName: string): string {
  return `Season: you ${r.won} · ${otherName} ${r.lost} · ${r.tied} ${r.tied === 1 ? "tie" : "ties"}`;
}

export function demeritTitle(d: Demerit, name: string): string {
  return `Late ${categoryLabel(d.category).toLowerCase()} · ${name}`;
}

export function awardWho(winners: Side[], otherName: string): string {
  if (winners.length === 0) return "Not yet";
  if (winners.length === 2) return "You both";
  return winners[0] === "me" ? "You" : otherName;
}

/** Words head-to-head may never use (H2H-6). */
export const H2H_BANNED = /winner|loser|lost to|beat|crush|lazy|slack|fail|shame|worse|behind|!/i;
