import type { CategoryKey } from "@/lib/categories";

export type Family = { id: string; timeZone: string };
export type Member = { id: string; displayName: string; isMe: boolean; isPlaceholder: boolean };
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

export type TodayItem = {
  id: string;
  category: CategoryKey;
  title: string | null;
  startsAt: Date;
  children: Child[];
  responsible: Member | null;
  note: string | null;
  completion: CompletionSummary | null;
};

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
