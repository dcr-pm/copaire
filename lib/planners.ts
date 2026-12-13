/**
 * Ready-made planners. Each turns a few answers into ordinary dated items that the family
 * can edit like any other. Pure functions, no dependencies.
 */
import type { CategoryKey } from "./categories";
import { addDays, daysBetween, isLocalDate } from "./time";

export const PLAN_KINDS = [
  {
    key: "holiday",
    label: "Holiday split",
    blurb: "Who has the children when, over a school holiday, with the handover day.",
  },
  {
    key: "school",
    label: "Back to school",
    blurb: "Supplies, labels, a packed bag and the first day's drop-off and pick-up.",
  },
  {
    key: "summer",
    label: "Summer handoffs",
    blurb: "Handoffs every week or two across the summer, alternating between you.",
  },
  {
    key: "care",
    label: "Care schedule",
    blurb: "A regular pattern of who has the children, like week on, week off.",
  },
] as const;

export type PlanKind = (typeof PLAN_KINDS)[number]["key"];

export const CARE_PATTERNS = [
  { key: "weeks", label: "Week on, week off" },
  { key: "223", label: "2-2-3 days" },
  { key: "weekends", label: "Every other weekend" },
] as const;

export type CarePattern = (typeof CARE_PATTERNS)[number]["key"];

export function isPlanKind(v: unknown): v is PlanKind {
  return PLAN_KINDS.some((k) => k.key === v);
}

export function planKindLabel(kind: string): string {
  return PLAN_KINDS.find((k) => k.key === kind)?.label ?? "Plan";
}

/** "a" is the parent the children start with; "b" is the other parent. */
type Who = "a" | "b" | null;

export type PlannedItem = { date: string; time: string; category: CategoryKey; title: string; who: Who };

export type Plan = { title: string; startsOn: string; endsOn: string; items: PlannedItem[] };

export type PlanInput = {
  kind: PlanKind;
  name: string;
  /** Names of the two parents, for item titles. */
  aName: string;
  bName: string;
  start: string;
  end: string;
  time: string;
  /** Holiday: the handover day. */
  handover?: string;
  /** School: the pick-up time. */
  pickUpTime?: string;
  /** Summer: weeks between handoffs. */
  every?: 1 | 2;
  /** Care schedule. */
  pattern?: CarePattern;
};

/** Most items one plan may create. */
export const MAX_PLAN_ITEMS = 120;

/** Turns the answers into a plan. Assumes they were checked with parsePlanInput. */
export function buildPlan(p: PlanInput): Plan {
  switch (p.kind) {
    case "holiday":
      return holiday(p);
    case "school":
      return school(p);
    case "summer":
      return summer(p);
    case "care":
      return care(p);
  }
}

function holiday(p: PlanInput): Plan {
  const name = p.name || "Holiday";
  const handover = p.handover ?? p.start;
  const items: PlannedItem[] = [
    { date: addDays(p.start, -1), time: "18:00", category: "other", title: `Pack bags for ${name}`, who: "a" },
    { date: p.start, time: p.time, category: "pick_up", title: `${name} starts with ${p.aName}`, who: "a" },
  ];
  if (handover > p.start && handover < p.end) {
    items.push({ date: handover, time: p.time, category: "drop_off", title: `${name} handover to ${p.bName}`, who: "a" });
  }
  items.push({ date: p.end, time: p.time, category: "drop_off", title: `${name} ends: back to the usual plan`, who: "b" });
  return { title: name, startsOn: addDays(p.start, -1), endsOn: p.end, items };
}

function school(p: PlanInput): Plan {
  const day = p.start;
  return {
    title: p.name || "Back to school",
    startsOn: addDays(day, -7),
    endsOn: day,
    items: [
      { date: addDays(day, -7), time: "10:00", category: "shopping", title: "Buy school supplies", who: null },
      { date: addDays(day, -3), time: "18:00", category: "other", title: "Label uniform and bags", who: null },
      { date: addDays(day, -1), time: "19:00", category: "homework", title: "Pack the school bag", who: null },
      { date: day, time: p.time, category: "drop_off", title: "First day drop-off", who: "a" },
      { date: day, time: p.pickUpTime ?? "15:15", category: "pick_up", title: "First day pick-up", who: "b" },
    ],
  };
}

function summer(p: PlanInput): Plan {
  const step = (p.every ?? 1) * 7;
  const items: PlannedItem[] = [
    { date: p.start, time: p.time, category: "pick_up", title: `Summer starts with ${p.aName}`, who: "a" },
  ];
  let withA = true;
  for (let d = addDays(p.start, step); d < p.end && items.length < MAX_PLAN_ITEMS - 1; d = addDays(d, step)) {
    items.push({
      date: d,
      time: p.time,
      category: "drop_off",
      title: `Summer handoff to ${withA ? p.bName : p.aName}`,
      who: withA ? "a" : "b",
    });
    withA = !withA;
  }
  items.push({ date: p.end, time: p.time, category: "drop_off", title: "Summer ends: back to the usual plan", who: withA ? "a" : "b" });
  return { title: p.name || "Summer", startsOn: p.start, endsOn: p.end, items };
}

/** Who has the children on day `i` (from 0) of a care pattern. */
export function careDay(pattern: CarePattern, i: number): "a" | "b" {
  const week = Math.floor(i / 7);
  const dow = i % 7; // 0 is the start day, treated as a Monday.
  switch (pattern) {
    case "weeks":
      return week % 2 === 0 ? "a" : "b";
    case "223": {
      const first: ("a" | "b")[] = ["a", "a", "b", "b", "a", "a", "a"];
      const own = first[dow];
      return week % 2 === 0 ? own : own === "a" ? "b" : "a";
    }
    case "weekends":
      return week % 2 === 1 && dow >= 4 ? "b" : "a";
  }
}

function care(p: PlanInput): Plan {
  const pattern = p.pattern ?? "weeks";
  const days = daysBetween(p.start, p.end) + 1;
  const items: PlannedItem[] = [];
  for (let i = 1; i < days && items.length < MAX_PLAN_ITEMS; i++) {
    const before = careDay(pattern, i - 1);
    const now = careDay(pattern, i);
    if (now !== before) {
      items.push({
        date: addDays(p.start, i),
        time: p.time,
        category: "drop_off",
        title: `Handover to ${now === "a" ? p.aName : p.bName}`,
        who: before,
      });
    }
  }
  return { title: p.name || "Care schedule", startsOn: p.start, endsOn: p.end, items };
}

// ---------------------------------------------------------------- form checks

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function clean(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

function isTime(v: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

/** Checks the planner form. Parent names come from the family, not the form. */
export function parsePlanInput(
  raw: Record<string, unknown>,
  names: { aName: string; bName: string },
): Parsed<PlanInput> {
  const kind = raw.kind;
  if (!isPlanKind(kind)) return { ok: false, error: "Choose a planner." };
  const name = clean(raw.name);
  if (name.length > 40) return { ok: false, error: "Keep the name to 40 characters." };
  const start = clean(raw.start);
  if (!isLocalDate(start)) return { ok: false, error: kind === "school" ? "Choose the first day of school." : "Choose a start date." };
  const time = clean(raw.time) || "17:00";
  if (!isTime(time)) return { ok: false, error: "Choose a time, for example 17:00." };

  const base = { kind, name, ...names, start, time };
  if (kind === "school") {
    const pickUpTime = clean(raw.pickUpTime) || "15:15";
    if (!isTime(pickUpTime)) return { ok: false, error: "Choose a pick-up time, for example 15:15." };
    return { ok: true, value: { ...base, end: start, pickUpTime } };
  }

  const end = clean(raw.end);
  if (!isLocalDate(end)) return { ok: false, error: "Choose an end date." };
  if (end <= start) return { ok: false, error: "The end date needs to be after the start date." };
  if (daysBetween(start, end) > 366) return { ok: false, error: "Keep a plan to a year or less." };

  if (kind === "holiday") {
    const handover = clean(raw.handover);
    if (handover && !isLocalDate(handover)) return { ok: false, error: "Choose a handover day." };
    if (handover && (handover <= start || handover >= end)) {
      return { ok: false, error: "The handover day needs to fall between the start and the end." };
    }
    return { ok: true, value: { ...base, end, handover: handover || undefined } };
  }
  if (kind === "summer") {
    const every = raw.every === "2" ? 2 : 1;
    return { ok: true, value: { ...base, end, every } };
  }
  const pattern = CARE_PATTERNS.find((c) => c.key === raw.pattern)?.key;
  if (!pattern) return { ok: false, error: "Choose a pattern." };
  return { ok: true, value: { ...base, end, pattern } };
}
