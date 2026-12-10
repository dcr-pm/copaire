/** Preset categories for items and quick-add. Keys match the database check constraint. */
export const CATEGORIES = [
  { key: "pick_up", label: "Pick-up" },
  { key: "drop_off", label: "Drop-off" },
  { key: "meal", label: "Meal" },
  { key: "bedtime", label: "Bedtime" },
  { key: "homework", label: "Homework" },
  { key: "appointment", label: "Appointment" },
  { key: "school_event", label: "School event" },
  { key: "activity", label: "Activity or sport" },
  { key: "sick_day", label: "Sick day care" },
  { key: "shopping", label: "Shopping for the child" },
  { key: "other", label: "Other" },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];

const LABELS = new Map<string, string>(CATEGORIES.map((c) => [c.key, c.label]));

export function isCategory(value: unknown): value is CategoryKey {
  return typeof value === "string" && LABELS.has(value);
}

export function categoryLabel(key: string): string {
  return LABELS.get(key) ?? "Other";
}
