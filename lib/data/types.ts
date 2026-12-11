import type { CategoryKey } from "@/lib/categories";

export type Family = {
  id: string;
  timeZone: string;
  /** Things the family aims to do together each week (TEAM-1). */
  weeklyGoal: number;
  /** Minutes after the start time before a timed item counts as late (DEM-2). */
  lateWindowMinutes: number;
  demeritsOn: boolean;
  /** `memberId` pays `percent` of shared expenses; the other parent the rest. Null member: 50/50. */
  expenseSplit: { memberId: string | null; percent: number };
  /** ISO 4217 code, for example "CAD". */
  currency: string;
};
export type Member = {
  id: string;
  displayName: string;
  isMe: boolean;
  isPlaceholder: boolean;
  competitionOptIn: boolean;
  /** When this parent last switched friendly competition on. */
  competitionSince: Date | null;
};
export type Child = { id: string; name: string };

export type Household = {
  family: Family;
  me: Member;
  members: Member[];
  children: Child[];
};

export type CompletionSummary = {
  id: string;
  doneAt: Date;
  doneBy: Member | null;
  mine: boolean;
};

/** One planned occurrence, ready for a screen: from a one-off item or a repeating series. */
export type Occurrence = {
  /** Occurrence key (see lib/occurrences). Pass it back to actions. */
  id: string;
  /** Local date this occurrence stands for. */
  date: string;
  category: CategoryKey;
  title: string | null;
  startsAt: Date;
  children: Child[];
  responsible: Member | null;
  note: string | null;
  status: "planned" | "skipped";
  /** "Every Monday and Wednesday" when it repeats. */
  repeats: string | null;
  completion: CompletionSummary | null;
};

export type TodayItem = Occurrence;

export type QuickAddEntry = {
  id: string;
  category: CategoryKey;
  children: Child[];
  doneAt: Date;
  doneBy: Member | null;
  mine: boolean;
  note: string | null;
};

/** What the Today screen needs, in one read. */
export type TodayView = {
  household: Household;
  now: Date;
  items: TodayItem[];
  otherToday: QuickAddEntry[];
  upcoming: TodayItem[];
};

/** A failure the person can act on. Messages are shown in the interface. */
export class UserFacingError extends Error {}
