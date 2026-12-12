/**
 * The game layer. Pure functions, tested in game.test.ts.
 *
 * Two kinds of fun, and never a comparison between parents:
 * - The family garden is shared. Everything anyone marks done grows it, and it only
 *   ever goes up. It is never split by parent.
 * - Badges and the weekly goal are personal. They are worked out from one parent's
 *   own entries and only that parent sees them.
 * Nothing here is stored on the record itself.
 */
import { addDays, daysBetween, startOfWeek } from "./time";

// ------------------------------------------------------------ family garden

export type GardenLevel = {
  level: number;
  name: string;
  /** Flowers the family has grown, all time. */
  flowers: number;
  /** Flowers needed for this level and the next. `next` is null at the top level. */
  from: number;
  next: number | null;
  nextName: string | null;
};

export const GARDEN_LEVELS = [
  { at: 0, name: "Bare soil" },
  { at: 1, name: "First sprout" },
  { at: 10, name: "Seedling patch" },
  { at: 25, name: "Flower bed" },
  { at: 60, name: "Cottage garden" },
  { at: 120, name: "Meadow" },
  { at: 250, name: "Orchard" },
  { at: 500, name: "Secret garden" },
  { at: 1000, name: "Botanical garden" },
] as const;

export function gardenLevel(flowers: number): GardenLevel {
  const n = Math.max(0, Math.floor(flowers));
  let i = 0;
  while (i + 1 < GARDEN_LEVELS.length && n >= GARDEN_LEVELS[i + 1].at) i += 1;
  const next = GARDEN_LEVELS[i + 1];
  return {
    level: i,
    name: GARDEN_LEVELS[i].name,
    flowers: n,
    from: GARDEN_LEVELS[i].at,
    next: next ? next.at : null,
    nextName: next ? next.name : null,
  };
}

/** How far through the current level, from 0 to 1. */
export function levelProgress(g: GardenLevel): number {
  if (g.next === null) return 1;
  return Math.min(1, (g.flowers - g.from) / (g.next - g.from));
}

// ------------------------------------------------------------ personal badges

/** One of your own entries, in the family's time zone. */
export type GameEntry = {
  /** Local date, YYYY-MM-DD. */
  date: string;
  /** Local minutes after midnight. */
  minutes: number;
  category: string;
  /** True for a planned item, false for "Did something else". */
  planned: boolean;
};

export type Badge = {
  key: string;
  title: string;
  /** How to earn it, in plain words. */
  how: string;
  /** Local date it was earned, or null if not yet. */
  earnedOn: string | null;
  /** How close, for badges not earned yet. */
  have: number;
  need: number;
};

type Rule = {
  key: string;
  title: string;
  how: string;
  need: number;
  /** Progress so far, given the running state after an entry. */
  measure: (s: RunState) => number;
};

type RunState = {
  total: number;
  planned: number;
  unplanned: number;
  early: number;
  late: number;
  /** Most things done in one day. */
  bestDay: number;
  /** Longest run of days in a row with something done. */
  bestRun: number;
  /** Most kinds of thing done in one week. */
  bestKinds: number;
  /** Longest run of weeks in a row with something done. */
  bestWeeks: number;
};

const RULES: Rule[] = [
  { key: "first", title: "First flower", how: "Mark your first thing done.", need: 1, measure: (s) => s.total },
  { key: "ten", title: "Ten handled", how: "Handle 10 things.", need: 10, measure: (s) => s.total },
  { key: "early", title: "Early bird", how: "Get something done before 8 a.m.", need: 1, measure: (s) => s.early },
  { key: "late", title: "Night shift", how: "Get something done after 8 p.m.", need: 1, measure: (s) => s.late },
  { key: "full", title: "Full house", how: "Handle 5 things in one day.", need: 5, measure: (s) => s.bestDay },
  { key: "extra", title: "Above and beyond", how: "Handle 5 things that weren't on the plan.", need: 5, measure: (s) => s.unplanned },
  { key: "kinds", title: "All-rounder", how: "Handle 4 different kinds of thing in one week.", need: 4, measure: (s) => s.bestKinds },
  { key: "plan", title: "Plan keeper", how: "Mark 25 planned items done.", need: 25, measure: (s) => s.planned },
  { key: "run", title: "Every day", how: "Do something 7 days in a row.", need: 7, measure: (s) => s.bestRun },
  { key: "fifty", title: "Fifty handled", how: "Handle 50 things.", need: 50, measure: (s) => s.total },
  { key: "month", title: "Steady month", how: "Do something every week for 4 weeks in a row.", need: 4, measure: (s) => s.bestWeeks },
  { key: "hundred", title: "Hundred club", how: "Handle 100 things.", need: 100, measure: (s) => s.total },
  { key: "season", title: "Steady season", how: "Do something every week for 12 weeks in a row.", need: 12, measure: (s) => s.bestWeeks },
  { key: "big", title: "Quarter thousand", how: "Handle 250 things.", need: 250, measure: (s) => s.total },
  { key: "year", title: "A whole year", how: "Do something every week for 52 weeks in a row.", need: 52, measure: (s) => s.bestWeeks },
  { key: "five-hundred", title: "Five hundred", how: "Handle 500 things.", need: 500, measure: (s) => s.total },
];

const EARLY_BEFORE = 8 * 60;
const LATE_FROM = 20 * 60;

/** Every badge, earned or not, with the date it was earned. Entries can be in any order. */
export function badges(entries: GameEntry[]): Badge[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.minutes - b.minutes);
  const s: RunState = { total: 0, planned: 0, unplanned: 0, early: 0, late: 0, bestDay: 0, bestRun: 0, bestKinds: 0, bestWeeks: 0 };
  const perDay = new Map<string, number>();
  const kindsPerWeek = new Map<string, Set<string>>();
  let lastDay: string | null = null;
  let run = 0;
  let lastWeek: string | null = null;
  let weeks = 0;
  const earned = new Map<string, string>();

  for (const e of sorted) {
    s.total += 1;
    if (e.planned) s.planned += 1;
    else s.unplanned += 1;
    if (e.minutes < EARLY_BEFORE) s.early += 1;
    if (e.minutes >= LATE_FROM) s.late += 1;

    const day = (perDay.get(e.date) ?? 0) + 1;
    perDay.set(e.date, day);
    s.bestDay = Math.max(s.bestDay, day);

    if (e.date !== lastDay) {
      run = lastDay !== null && daysBetween(lastDay, e.date) === 1 ? run + 1 : 1;
      lastDay = e.date;
      s.bestRun = Math.max(s.bestRun, run);
    }

    const week = startOfWeek(e.date);
    const kinds = kindsPerWeek.get(week) ?? new Set<string>();
    kinds.add(e.category);
    kindsPerWeek.set(week, kinds);
    s.bestKinds = Math.max(s.bestKinds, kinds.size);

    if (week !== lastWeek) {
      weeks = lastWeek !== null && addDays(lastWeek, 7) === week ? weeks + 1 : 1;
      lastWeek = week;
      s.bestWeeks = Math.max(s.bestWeeks, weeks);
    }

    for (const r of RULES) if (!earned.has(r.key) && r.measure(s) >= r.need) earned.set(r.key, e.date);
  }

  return RULES.map((r) => ({
    key: r.key,
    title: r.title,
    how: r.how,
    earnedOn: earned.get(r.key) ?? null,
    have: Math.min(r.need, r.measure(s)),
    need: r.need,
  }));
}

/** The badges not earned yet that are closest to done, for "Up next". */
export function nextBadges(list: Badge[], count: number): Badge[] {
  return list
    .filter((b) => b.earnedOn === null)
    .map((b, i) => ({ b, i }))
    .sort((x, y) => y.b.have / y.b.need - x.b.have / x.b.need || x.i - y.i)
    .slice(0, count)
    .map((x) => x.b);
}

// ------------------------------------------------------------ weekly goal

export type WeeklyGoal = {
  /** Days this week with something done that the goal asks for. */
  target: number;
  /** Days so far this week with something done. */
  days: number;
  reached: boolean;
};

/**
 * A personal goal that sets itself: do something on a few days this week.
 * It starts at 3 days and grows by one past last week, up to every day, so it
 * stays within reach. A quiet week never lowers it below 3, and nothing is lost.
 */
export function weeklyGoal(doneDates: Iterable<string>, today: string): WeeklyGoal {
  const thisWeek = startOfWeek(today);
  const lastWeek = addDays(thisWeek, -7);
  const now = new Set<string>();
  const before = new Set<string>();
  for (const d of doneDates) {
    const w = startOfWeek(d);
    if (w === thisWeek && d <= today) now.add(d);
    else if (w === lastWeek) before.add(d);
  }
  const target = Math.min(7, Math.max(3, before.size + 1));
  return { target, days: now.size, reached: now.size >= target };
}
