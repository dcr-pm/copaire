import "server-only";
import type { GameSettings } from "@/lib/validation";
import { getSession } from "./session";
import { UserFacingError, type Household } from "./types";

async function db() {
  const session = await getSession();
  if (!session) throw new UserFacingError("Your session has ended. Sign in again to continue.");
  return session.supabase;
}

/** Switches friendly competition on or off for the signed-in parent only (H2H-1). */
export async function setCompetition(household: Household, on: boolean): Promise<void> {
  const { data, error } = await (await db())
    .from("member")
    .update({ competition_opt_in: on })
    .eq("id", household.me.id)
    .select("id");
  if (error || !data?.length) throw new Error("Could not change friendly competition");
}

export async function saveGameSettings(household: Household, s: GameSettings): Promise<void> {
  const { data, error } = await (await db())
    .from("family")
    .update({
      weekly_goal: s.weeklyGoal,
      late_window_minutes: s.lateWindowMinutes,
      demerits_on: s.demeritsOn,
      // The split is stored from your side; it applies to expenses logged from now on (EXP-3).
      ...(s.mySplitPercent === null
        ? {}
        : { expense_split_member_id: s.mySplitPercent === 50 ? null : household.me.id, expense_split_percent: s.mySplitPercent }),
    })
    .eq("id", household.family.id)
    .select("id");
  if (error || !data?.length) throw new Error("Could not save game settings");
}
