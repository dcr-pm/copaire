/**
 * Who has friendly competition on, and whether head-to-head can show (H2H-1, H2H-2).
 * Pure: takes the family's members as the data layer gives them.
 */
export type CompetitionMember = { id: string; displayName: string; isMe: boolean; isPlaceholder: boolean; competitionOptIn: boolean };

export type CompetitionState = {
  me: CompetitionMember;
  other: CompetitionMember | null;
  /** True only while both parents have it on, and the other parent has their own account. */
  headToHead: boolean;
};

export function competitionState(members: CompetitionMember[]): CompetitionState {
  const me = members.find((m) => m.isMe);
  if (!me) throw new Error("No signed-in member");
  // Version 1 compares two parents: you and the first other parent.
  const other = members.find((m) => !m.isMe) ?? null;
  const headToHead = !!other && !other.isPlaceholder && me.competitionOptIn && other.competitionOptIn;
  return { me, other, headToHead };
}
