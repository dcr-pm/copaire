/**
 * Family Circle logic: the family streak, the daily drawing prompt, challenge progress and
 * drawing validation. Pure functions, no dependencies.
 */
import { addDays, daysBetween, formatLocalDate, formatTime, localDate } from "./time";

export const CIRCLE_KINDS = [
  { key: "grandparent", label: "Grandparent" },
  { key: "sitter", label: "Sitter" },
  { key: "kid", label: "Older child" },
  { key: "other", label: "Someone else" },
] as const;

export type CircleKind = (typeof CIRCLE_KINDS)[number]["key"];

export function isCircleKind(value: unknown): value is CircleKind {
  return CIRCLE_KINDS.some((k) => k.key === value);
}

export function kindLabel(kind: string): string {
  if (kind === "parent") return "Parent";
  return CIRCLE_KINDS.find((k) => k.key === kind)?.label ?? "Family";
}

/** Most people one circle can hold, besides the parents. */
export const CIRCLE_LIMIT = 10;

/**
 * Days in a row that anyone in the circle did something: logged care, posted, watered or
 * checked in. Today still counts as "in a row" before anyone has done anything today,
 * so the streak never looks broken in the morning. A missed day resets it quietly to 0.
 */
export function circleStreak(activeDays: Iterable<string>, today: string): number {
  const set = new Set(activeDays);
  let day = set.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (set.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

const PROMPTS = [
  "Draw your favourite animal",
  "Draw what you ate today",
  "Draw the weather outside",
  "Draw your best friend",
  "Draw a monster that is friendly",
  "Draw your room",
  "Draw something that made you laugh",
  "Draw a house for a mouse",
  "Draw your favourite toy",
  "Draw a rocket going to space",
  "Draw a fish with a hat",
  "Draw the moon and the stars",
  "Draw a tree in every season",
  "Draw your family as animals",
  "Draw a car from the future",
  "Draw your favourite fruit",
  "Draw a dragon having a picnic",
  "Draw something you saw today",
  "Draw a castle",
  "Draw a rainbow",
  "Draw your dream playground",
  "Draw a robot helper",
  "Draw a bird in a nest",
  "Draw your shoes",
  "Draw a sandwich as tall as you",
  "Draw an island",
  "Draw a snowman",
  "Draw a flower garden",
  "Draw a bus full of animals",
  "Draw how you feel today",
  "Draw a card for someone you love",
] as const;

/** The same prompt for the whole family all day. */
export function drawingPrompt(date: string): string {
  const n = Math.abs(daysBetween("2026-01-01", date));
  return PROMPTS[n % PROMPTS.length];
}

export type ChallengeProgress = { days: number; target: number; done: boolean };

/** A challenge counts days with at least one check-in, by anyone. */
export function challengeProgress(checkInDays: Iterable<string>, target: number): ChallengeProgress {
  const days = new Set(checkInDays).size;
  return { days, target, done: days >= target };
}

// ---------------------------------------------------------------- drawings

/** Drawings are on a square board this many units wide. */
export const BOARD = 300;
export const PEN_COLORS = ["#2b2b2b", "#e4572e", "#f3a712", "#29a36a", "#2f80ed", "#9b51e0", "#ff7eb6"] as const;
export const PEN_SIZES = [4, 8, 16] as const;
const MAX_STROKES = 300;
const MAX_POINTS = 6000;

/** One pen stroke: colour, size and a flat list of x, y pairs. */
export type Stroke = { c: string; s: number; p: number[] };

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/** Checks a drawing sent from the device before it is saved. */
export function parseDrawing(raw: unknown): Parsed<Stroke[]> {
  let data = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return { ok: false, error: "That drawing could not be read. Try again." };
    }
  }
  if (!Array.isArray(data) || data.length === 0) return { ok: false, error: "Draw something first." };
  if (data.length > MAX_STROKES) return { ok: false, error: "That drawing is too big. Clear a little and try again." };
  let points = 0;
  const out: Stroke[] = [];
  for (const s of data) {
    if (!s || typeof s !== "object") return { ok: false, error: "That drawing could not be read. Try again." };
    const { c, s: size, p } = s as Record<string, unknown>;
    if (typeof c !== "string" || !(PEN_COLORS as readonly string[]).includes(c)) {
      return { ok: false, error: "That drawing could not be read. Try again." };
    }
    if (typeof size !== "number" || !(PEN_SIZES as readonly number[]).includes(size)) {
      return { ok: false, error: "That drawing could not be read. Try again." };
    }
    if (!Array.isArray(p) || p.length < 2 || p.length % 2 !== 0) {
      return { ok: false, error: "That drawing could not be read. Try again." };
    }
    const pts: number[] = [];
    for (const v of p) {
      if (typeof v !== "number" || !Number.isFinite(v)) return { ok: false, error: "That drawing could not be read. Try again." };
      pts.push(Math.min(BOARD, Math.max(0, Math.round(v))));
    }
    points += pts.length / 2;
    if (points > MAX_POINTS) return { ok: false, error: "That drawing is too big. Clear a little and try again." };
    out.push({ c, s: size, p: pts });
  }
  return { ok: true, value: out };
}

/** SVG path data for a stroke. A single tap becomes a dot. */
export function strokePath(points: number[]): string {
  if (points.length === 2) return `M${points[0]} ${points[1]}l0 0.1`;
  let d = `M${points[0]} ${points[1]}`;
  for (let i = 2; i < points.length; i += 2) d += `L${points[i]} ${points[i + 1]}`;
  return d;
}

// ---------------------------------------------------------------- form checks

function clean(v: unknown): string {
  return typeof v === "string" ? v.replace(/[ \t]+/g, " ").trim() : "";
}

/** A short note for the circle feed. Line breaks are kept. */
export function parsePost(raw: unknown): Parsed<string> {
  const body = clean(raw).replace(/\n{3,}/g, "\n\n");
  if (!body) return { ok: false, error: "Write something first." };
  if (body.length > 500) return { ok: false, error: "Keep it under 500 characters." };
  return { ok: true, value: body };
}

/** A name for someone in the circle, or for the person an invite is for. */
export function parseCircleName(raw: unknown): Parsed<string> {
  const name = clean(raw).replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Enter a name." };
  if (name.length > 50) return { ok: false, error: "Use 50 characters or fewer for the name." };
  return { ok: true, value: name };
}

export function parseInvite(raw: { name: unknown; kind: unknown }): Parsed<{ label: string; kind: CircleKind }> {
  const name = parseCircleName(raw.name);
  if (!name.ok) return name;
  if (!isCircleKind(raw.kind)) return { ok: false, error: "Choose who they are to your family." };
  return { ok: true, value: { label: name.value, kind: raw.kind } };
}

export function parseChallenge(raw: { title: unknown; days: unknown }): Parsed<{ title: string; days: number }> {
  const title = clean(raw.title).replace(/\s+/g, " ");
  if (!title) return { ok: false, error: "Name the challenge, for example \"Screen-free dinner\"." };
  if (title.length > 80) return { ok: false, error: "Use 80 characters or fewer for the challenge." };
  const days = Number(raw.days);
  if (!Number.isInteger(days) || days < 1 || days > 7) return { ok: false, error: "Choose 1 to 7 days." };
  return { ok: true, value: { title, days } };
}

/** "3:30 p.m.", "Yesterday, 3:30 p.m." or "Dec 4, 3:30 p.m." in the family's time zone. */
export function postTimeLabel(at: Date, now: Date, timeZone: string): string {
  const day = localDate(at, timeZone);
  const today = localDate(now, timeZone);
  const time = formatTime(at, timeZone);
  if (day === today) return time;
  if (day === addDays(today, -1)) return `Yesterday, ${time}`;
  return `${formatLocalDate(day, { month: "short", day: "numeric" })}, ${time}`;
}
