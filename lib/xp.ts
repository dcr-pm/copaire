/**
 * XP, levels and lateness. Pure functions, worked out from completions when a
 * screen is drawn. Nothing here is ever stored on a log entry (SPEC: XP-1 to XP-3, DEM-2).
 */
import { addDays, localDate, startOfWeek } from "./time";

export const XP_PLANNED = 10;
export const XP_ON_TIME = 5;
export const XP_QUICK_ADD = 5;
export const XP_STREAK_WEEK = 25;

/** Categories where running late is counted (DEM-2). */
export const TIMED_CATEGORIES: ReadonlySet<string> = new Set([
  "pick_up",
  "drop_off",
  "appointment",
  "school_event",
  "activity",
]);

export type XpEntry = {
  doneAt: Date;
  /** When the planned item started. Null for "Did something else". */
  scheduledFor: Date | null;
  category: string;
};

/** Marked done no later than the late window after its start time. */
export function isOnTime(e: XpEntry, lateWindowMinutes: number): boolean {
  if (!e.scheduledFor) return false;
  return e.doneAt.getTime() <= e.scheduledFor.getTime() + lateWindowMinutes * 60_000;
}

/** A timed planned item marked done after the late window (DEM-2). */
export function isLate(e: XpEntry, lateWindowMinutes: number): boolean {
  return e.scheduledFor !== null && TIMED_CATEGORIES.has(e.category) && !isOnTime(e, lateWindowMinutes);
}

/** Minutes after the start time it was marked done, rounded down. */
export function minutesLate(e: XpEntry): number {
  if (!e.scheduledFor) return 0;
  return Math.max(0, Math.floor((e.doneAt.getTime() - e.scheduledFor.getTime()) / 60_000));
}

/** XP for one entry: +10 planned, +5 more on time, +5 for "Did something else". */
export function entryXp(e: XpEntry, lateWindowMinutes: number): number {
  if (!e.scheduledFor) return XP_QUICK_ADD;
  return XP_PLANNED + (isOnTime(e, lateWindowMinutes) ? XP_ON_TIME : 0);
}

/** What a planned item still to do can earn, as shown on Today. */
export const PLANNED_XP_LABEL = `+${XP_PLANNED} XP, +${XP_ON_TIME} on time`;

/**
 * XP earned in each week (keyed by its Monday). A week with an entry that follows a week
 * with an entry keeps the streak going and earns +25.
 */
export function xpByWeek(entries: XpEntry[], timeZone: string, lateWindowMinutes: number): Map<string, number> {
  const weeks = new Map<string, number>();
  for (const e of entries) {
    const w = startOfWeek(localDate(e.doneAt, timeZone));
    weeks.set(w, (weeks.get(w) ?? 0) + entryXp(e, lateWindowMinutes));
  }
  for (const w of [...weeks.keys()]) {
    if (weeks.has(addDays(w, -7))) weeks.set(w, weeks.get(w)! + XP_STREAK_WEEK);
  }
  return weeks;
}

export function totalXp(entries: XpEntry[], timeZone: string, lateWindowMinutes: number): number {
  let sum = 0;
  for (const v of xpByWeek(entries, timeZone, lateWindowMinutes).values()) sum += v;
  return sum;
}

// ---------------------------------------------------------------- levels

/** XP needed for levels 1 to 10; after that every 1,000 more (XP-3). */
const THRESHOLDS = [0, 50, 150, 300, 500, 750, 1000, 1500, 2000, 2750] as const;
const NAMES = [
  "Just starting",
  "Finding the rhythm",
  "Showing up",
  "Getting it done",
  "In the groove",
  "Dependable",
  "Steady hands",
  "Rock solid",
  "Anchor",
  "Keystone",
] as const;

export function levelThreshold(level: number): number {
  if (level <= THRESHOLDS.length) return THRESHOLDS[Math.max(1, level) - 1];
  return THRESHOLDS.at(-1)! + (level - THRESHOLDS.length) * 1000;
}

export function levelName(level: number): string {
  if (level <= NAMES.length) return NAMES[Math.max(1, level) - 1];
  return `${NAMES.at(-1)} ${level - NAMES.length + 1}`;
}

export type Level = {
  level: number;
  name: string;
  xp: number;
  /** XP where this level started. */
  floor: number;
  /** XP where the next level starts. */
  next: number;
  nextName: string;
  toNext: number;
  /** 0 to 1, how far through this level. */
  progress: number;
};

export function levelFor(xp: number): Level {
  const safe = Math.max(0, Math.floor(xp));
  let level = 1;
  while (levelThreshold(level + 1) <= safe) level += 1;
  const floor = levelThreshold(level);
  const next = levelThreshold(level + 1);
  return {
    level,
    name: levelName(level),
    xp: safe,
    floor,
    next,
    nextName: levelName(level + 1),
    toNext: next - safe,
    progress: (safe - floor) / (next - floor),
  };
}
