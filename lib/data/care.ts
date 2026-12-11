import "server-only";
import { totalMinutes } from "@/lib/care";
import { addDays, localDate, startOfWeek, zonedToUtc } from "@/lib/time";
import { getSession } from "./session";
import { UserFacingError, type Household } from "./types";

export type CareSession = { id: string; memberId: string; childIds: string[]; startedAt: Date; endedAt: Date | null };

type Row = { id: string; member_id: string; child_ids: string[]; started_at: string; ended_at: string | null };
const COLUMNS = "id, member_id, child_ids, started_at, ended_at";

const toSession = (r: Row): CareSession => ({
  id: r.id,
  memberId: r.member_id,
  childIds: r.child_ids,
  startedAt: new Date(r.started_at),
  endedAt: r.ended_at ? new Date(r.ended_at) : null,
});

async function db() {
  const session = await getSession();
  if (!session) throw new UserFacingError("Your session has ended. Sign in again to continue.");
  return session.supabase;
}

/** The signed-in parent's running timer and their own total this week. Private to them (CARE-2). */
export async function getMyCare(household: Household): Promise<{ running: CareSession | null; weekMinutes: number }> {
  const tz = household.family.timeZone;
  const week = startOfWeek(localDate(new Date(), tz));
  const from = zonedToUtc(week, "00:00", tz);
  const to = zonedToUtc(addDays(week, 7), "00:00", tz);
  const supabase = await db();
  const [running, done] = await Promise.all([
    supabase.from("care_session").select(COLUMNS).eq("member_id", household.me.id).is("ended_at", null).maybeSingle(),
    supabase
      .from("care_session")
      .select(COLUMNS)
      .eq("member_id", household.me.id)
      .gte("started_at", from.toISOString())
      .lt("started_at", to.toISOString()),
  ]);
  if (running.error || done.error) throw new Error("Could not load care time");
  return {
    running: running.data ? toSession(running.data as Row) : null,
    weekMinutes: totalMinutes((done.data as Row[]).map(toSession), from, to),
  };
}

/** Finished sessions in a time range, for the effort log. */
export async function getCareSessions(
  household: Household,
  from: Date,
  to: Date,
  filter: { person: string | null; child: string | null },
): Promise<CareSession[]> {
  let q = (await db())
    .from("care_session")
    .select(COLUMNS)
    .eq("family_id", household.family.id)
    .not("ended_at", "is", null)
    .gte("started_at", from.toISOString())
    .lt("started_at", to.toISOString())
    .order("started_at", { ascending: false })
    .limit(1000);
  if (filter.person) q = q.eq("member_id", filter.person);
  if (filter.child) q = q.contains("child_ids", [filter.child]);
  const { data, error } = await q;
  if (error) throw new Error("Could not load care time");
  return (data as Row[]).map(toSession);
}

/** Starts the timer. The server sets the start time. */
export async function startCare(household: Household, childIds: string[]): Promise<void> {
  const { error } = await (await db())
    .from("care_session")
    .insert({ family_id: household.family.id, member_id: household.me.id, child_ids: childIds });
  if (error) {
    if (error.code === "23505") throw new UserFacingError("Your care timer is already running.");
    throw new Error("Could not start the timer");
  }
}

/** Stops the timer. The server sets the end time, whatever the device sends. */
export async function stopCare(household: Household, id: string): Promise<void> {
  const { data, error } = await (await db())
    .from("care_session")
    .update({ ended_at: new Date().toISOString() })
    .eq("id", id)
    .eq("member_id", household.me.id)
    .is("ended_at", null)
    .select("id");
  if (error) throw new Error("Could not stop the timer");
  if (!data?.length) throw new UserFacingError("That timer was already stopped. Refresh to see the latest.");
}

/** Removes a session started by mistake. */
export async function discardCare(household: Household, id: string): Promise<void> {
  const { error } = await (await db()).from("care_session").delete().eq("id", id).eq("member_id", household.me.id);
  if (error) throw new Error("Could not remove the timer");
}
