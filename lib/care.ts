/** Care time (CARE-1, CARE-2). Pure helpers. */

/** "45 min", "1 h", "1 h 30 min". */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}

export function minutesBetween(start: Date, end: Date): number {
  return Math.max(0, (end.getTime() - start.getTime()) / 60_000);
}

/** Total minutes of finished sessions that started in [from, to). */
export function totalMinutes(sessions: { startedAt: Date; endedAt: Date | null }[], from: Date, to: Date): number {
  let sum = 0;
  for (const s of sessions) {
    if (!s.endedAt || s.startedAt < from || s.startedAt >= to) continue;
    sum += minutesBetween(s.startedAt, s.endedAt);
  }
  return sum;
}
