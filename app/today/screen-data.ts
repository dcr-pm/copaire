import { categoryLabel } from "@/lib/categories";
import type { Member, TodayItem, TodayView } from "@/lib/data/types";
import { formatDayLabel, formatLongDate, formatTime } from "@/lib/time";
import type { HeroProgress } from "@/components/hero-card";

/** Plain, pre-formatted data for the Today screen, so the browser never has to guess the time zone. */
export type ScreenItem = {
  id: string;
  what: string;
  time: string;
  day: string;
  children: string;
  responsible: string;
  note: string | null;
  skipped: boolean;
  repeats: string | null;
  done: { by: string; at: string } | null;
};

export type ScreenData = {
  dateLabel: string;
  myName: string;
  items: ScreenItem[];
  alsoDone: { id: string; what: string; children: string; by: string; at: string; note: string | null }[];
  upcoming: ScreenItem[];
  children: { id: string; name: string }[];
  progress: HeroProgress;
  team: { done: number; goal: number; progress: number };
  /** Expenses dated later, for "Coming up" (EXP-8). */
  upcomingExpenses: { id: string; what: string; children: string; amount: string; paidBy: string; day: string }[];
};

function who(m: Member | null, fallback: string): string {
  if (!m) return fallback;
  return m.isMe ? "You" : m.displayName;
}

function names(list: { name: string }[]): string {
  return list.map((c) => c.name).join(", ");
}

export function toScreenData(
  view: TodayView,
  progress: HeroProgress,
  team: ScreenData["team"],
  upcomingExpenses: ScreenData["upcomingExpenses"] = [],
): ScreenData {
  const tz = view.household.family.timeZone;
  const toItem = (i: TodayItem): ScreenItem => ({
    id: i.id,
    what: i.title ?? categoryLabel(i.category),
    time: formatTime(i.startsAt, tz),
    day: formatDayLabel(i.startsAt, view.now, tz),
    children: names(i.children),
    responsible: who(i.responsible, "Unassigned"),
    note: i.note,
    skipped: i.status === "skipped" && !i.completion,
    repeats: i.repeats,
    done: i.completion
      ? { by: who(i.completion.doneBy, "Someone"), at: formatTime(i.completion.doneAt, tz) }
      : null,
  });

  return {
    dateLabel: formatLongDate(view.now, tz),
    myName: view.household.me.displayName,
    items: view.items.map(toItem),
    alsoDone: view.otherToday.map((c) => ({
      id: c.id,
      what: categoryLabel(c.category),
      children: names(c.children),
      by: who(c.doneBy, "Someone"),
      at: formatTime(c.doneAt, tz),
      note: c.note,
    })),
    upcoming: view.upcoming.map(toItem),
    children: view.household.children,
    progress: {
      level: progress.level,
      name: progress.name,
      xp: progress.xp,
      next: progress.next,
      toNext: progress.toNext,
      progress: progress.progress,
      streakWeeks: progress.streakWeeks,
    },
    team,
    upcomingExpenses,
  };
}
