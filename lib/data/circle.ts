import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { challengeProgress, circleStreak, CIRCLE_LIMIT, type ChallengeProgress, type CircleKind, type Stroke } from "@/lib/circle";
import { gardenLevel, type GardenLevel } from "@/lib/game";
import { addDays, localDate, startOfWeek } from "@/lib/time";
import { getSession } from "./session";
import { UserFacingError } from "./types";

/** Where the signed-in person belongs: as a parent, or as an invited circle member. */
export type Circle = {
  familyId: string;
  timeZone: string;
  me: { id: string; name: string; kind: string; isParent: boolean };
};

export type CirclePerson = { id: string; name: string; kind: string; isParent: boolean; isMe: boolean };

export type CirclePost = {
  id: string;
  kind: "note" | "drawing";
  body: string | null;
  drawing: Stroke[] | null;
  prompt: string | null;
  createdAt: Date;
  author: CirclePerson | null;
  canDelete: boolean;
};

export type Challenge = {
  id: string;
  title: string;
  progress: ChallengeProgress;
  checkedInToday: boolean;
  /** Names of the people who checked in today. A team view, never a count per person. */
  todayNames: string[];
};

export type CircleView = {
  circle: Circle;
  today: string;
  people: CirclePerson[];
  posts: CirclePost[];
  garden: GardenLevel;
  wateredToday: boolean;
  watersToday: number;
  loggedToday: boolean;
  challenge: Challenge | null;
  streak: number;
  drewToday: boolean;
};

export type PendingInvite = { id: string; label: string; kind: CircleKind; expiresAt: Date };

const FEED_LIMIT = 60;
const STREAK_WINDOW_DAYS = 120;

async function db() {
  const session = await getSession();
  if (!session) throw new UserFacingError("Your session has ended. Sign in again to continue.");
  return session.supabase;
}

type MyCircleRow = { family_id: string; time_zone: string; me_id: string; me_name: string; me_kind: string; is_parent: boolean };

/** The signed-in person's circle, or why there is none. */
export async function getCircle(): Promise<Circle | "signed-out" | "none"> {
  const session = await getSession();
  if (!session) return "signed-out";
  const { data, error } = await session.supabase.rpc("my_circle");
  if (error) throw new Error("Could not load your family circle");
  const row = (data as MyCircleRow[] | null)?.[0];
  if (!row) return "none";
  return {
    familyId: row.family_id,
    timeZone: row.time_zone,
    me: { id: row.me_id, name: row.me_name, kind: row.me_kind, isParent: row.is_parent },
  };
}

export async function requireCircle(): Promise<Circle> {
  const c = await getCircle();
  if (c === "signed-out") throw new UserFacingError("Your session has ended. Sign in again to continue.");
  if (c === "none") throw new UserFacingError("You are not in a family circle yet.");
  return c;
}

function requireParent(circle: Circle) {
  if (!circle.me.isParent) throw new UserFacingError("Only a parent can do that.");
}

/** Everything the circle screen shows, in one read. */
export async function getCircleView(circle: Circle): Promise<CircleView> {
  const supabase = await db();
  const fid = circle.familyId;
  const tz = circle.timeZone;
  const today = localDate(new Date(), tz);
  const since = addDays(today, -STREAK_WINDOW_DAYS);
  const week = startOfWeek(today);

  const [people, posts, garden, waters, challenge] = await Promise.all([
    supabase.rpc("circle_people", { fid }),
    supabase
      .from("circle_post")
      .select("id, kind, body, drawing, prompt, created_at, author_member_id, author_circle_member_id")
      .eq("family_id", fid)
      .order("created_at", { ascending: false })
      .limit(FEED_LIMIT),
    supabase.rpc("circle_garden", { fid, since }),
    supabase
      .from("garden_water")
      .select("day, author_member_id, author_circle_member_id")
      .eq("family_id", fid)
      .gte("day", since),
    supabase
      .from("family_challenge")
      .select("id, title, target_days, challenge_check_in (day, author_member_id, author_circle_member_id)")
      .eq("family_id", fid)
      .eq("week_start", week)
      .maybeSingle(),
  ]);
  if (people.error || posts.error || garden.error || waters.error || challenge.error) {
    throw new Error("Could not load your family circle");
  }

  const personList: CirclePerson[] = (
    people.data as { id: string; name: string; kind: string; is_parent: boolean; is_me: boolean }[]
  ).map((p) => ({ id: p.id, name: p.name, kind: p.kind, isParent: p.is_parent, isMe: p.is_me }));
  const byId = new Map(personList.map((p) => [p.id, p]));
  const authorOf = (r: { author_member_id: string | null; author_circle_member_id: string | null }) =>
    byId.get(r.author_member_id ?? r.author_circle_member_id ?? "") ?? null;

  type PostRow = {
    id: string;
    kind: "note" | "drawing";
    body: string | null;
    drawing: Stroke[] | null;
    prompt: string | null;
    created_at: string;
    author_member_id: string | null;
    author_circle_member_id: string | null;
  };
  const postList: CirclePost[] = (posts.data as PostRow[]).map((r) => {
    const author = authorOf(r);
    return {
      id: r.id,
      kind: r.kind,
      body: r.body,
      drawing: r.drawing,
      prompt: r.prompt,
      createdAt: new Date(r.created_at),
      author,
      canDelete: circle.me.isParent || Boolean(author?.isMe),
    };
  });

  const g = (garden.data as { flowers: number; logged_days: string[] }[] | null)?.[0];
  const loggedDays = g?.logged_days ?? [];
  type WaterRow = { day: string; author_member_id: string | null; author_circle_member_id: string | null };
  const waterRows = waters.data as WaterRow[];
  const todaysWaters = waterRows.filter((w) => w.day === today);

  let challengeView: Challenge | null = null;
  const active = new Set<string>([...loggedDays, ...waterRows.map((w) => w.day)]);
  for (const p of postList) active.add(localDate(p.createdAt, tz));
  if (challenge.data) {
    const c = challenge.data as {
      id: string;
      title: string;
      target_days: number;
      challenge_check_in: { day: string; author_member_id: string | null; author_circle_member_id: string | null }[];
    };
    const checks = c.challenge_check_in ?? [];
    for (const x of checks) active.add(x.day);
    const todayChecks = checks.filter((x) => x.day === today);
    challengeView = {
      id: c.id,
      title: c.title,
      progress: challengeProgress(checks.map((x) => x.day), c.target_days),
      checkedInToday: todayChecks.some((x) => authorOf(x)?.isMe),
      todayNames: todayChecks.map((x) => authorOf(x)?.name).filter((n): n is string => Boolean(n)),
    };
  }

  return {
    circle,
    today,
    people: personList,
    posts: postList,
    garden: gardenLevel(Number(g?.flowers ?? 0)),
    wateredToday: todaysWaters.some((w) => authorOf(w)?.isMe),
    watersToday: todaysWaters.length,
    loggedToday: loggedDays.includes(today),
    challenge: challengeView,
    streak: circleStreak(active, today),
    drewToday: postList.some((p) => p.kind === "drawing" && p.author?.isMe && localDate(p.createdAt, tz) === today),
  };
}

/** The family garden's flowers, including waters on logged days. Used by parents' screens too. */
export async function getGardenFlowers(familyId: string, since: string): Promise<{ flowers: number; loggedDays: string[] }> {
  const { data, error } = await (await db()).rpc("circle_garden", { fid: familyId, since });
  if (error) throw new Error("Could not load the garden");
  const g = (data as { flowers: number; logged_days: string[] }[] | null)?.[0];
  return { flowers: Number(g?.flowers ?? 0), loggedDays: g?.logged_days ?? [] };
}

// ---------------------------------------------------------------- feed and games

export async function addPost(circle: Circle, body: string): Promise<void> {
  const { error } = await (await db()).from("circle_post").insert({ family_id: circle.familyId, kind: "note", body });
  if (error) throw new Error("Could not post");
}

export async function addDrawing(circle: Circle, drawing: Stroke[], prompt: string | null): Promise<void> {
  const { error } = await (await db())
    .from("circle_post")
    .insert({ family_id: circle.familyId, kind: "drawing", drawing, prompt });
  if (error) throw new Error("Could not post drawing");
}

export async function deletePost(circle: Circle, postId: string): Promise<void> {
  const { data, error } = await (await db())
    .from("circle_post")
    .delete()
    .eq("id", postId)
    .eq("family_id", circle.familyId)
    .select("id");
  if (error) throw new Error("Could not delete post");
  if (!data?.length) throw new UserFacingError("That post is already gone, or only its author or a parent can delete it.");
}

export async function waterGarden(circle: Circle): Promise<void> {
  const { error } = await (await db()).from("garden_water").insert({ family_id: circle.familyId });
  if (error) {
    if (error.code === "23505") throw new UserFacingError("You already watered the garden today. Come back tomorrow.");
    throw new Error("Could not water the garden");
  }
}

/** Sets this week's challenge, or changes it if there is one. Parents only. */
export async function setChallenge(circle: Circle, title: string, days: number): Promise<void> {
  requireParent(circle);
  const supabase = await db();
  const week = startOfWeek(localDate(new Date(), circle.timeZone));
  const { data: existing, error: readErr } = await supabase
    .from("family_challenge")
    .select("id")
    .eq("family_id", circle.familyId)
    .eq("week_start", week)
    .maybeSingle();
  if (readErr) throw new Error("Could not save the challenge");
  const { error } = existing
    ? await supabase.from("family_challenge").update({ title, target_days: days }).eq("id", existing.id)
    : await supabase.from("family_challenge").insert({ family_id: circle.familyId, title, target_days: days });
  if (error) throw new Error("Could not save the challenge");
}

export async function checkIn(circle: Circle, challengeId: string): Promise<void> {
  const { error } = await (await db())
    .from("challenge_check_in")
    .insert({ challenge_id: challengeId, family_id: circle.familyId });
  if (error) {
    if (error.code === "23505") throw new UserFacingError("You already checked in today.");
    if (error.message.includes("ended")) throw new UserFacingError("That challenge has ended. Refresh to see this week's.");
    throw new Error("Could not check in");
  }
}

// ---------------------------------------------------------------- members and invites

/** Creates an invite and returns the one-time token for the link. Only its hash is stored. */
export async function createInvite(circle: Circle, label: string, kind: CircleKind): Promise<string> {
  requireParent(circle);
  const supabase = await db();
  const { count, error: countErr } = await supabase
    .from("circle_member")
    .select("id", { count: "exact", head: true })
    .eq("family_id", circle.familyId);
  if (countErr) throw new Error("Could not create invite");
  if ((count ?? 0) >= CIRCLE_LIMIT) throw new UserFacingError(`Your circle is full. It can hold ${CIRCLE_LIMIT} people besides parents.`);

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
  const { error } = await supabase
    .from("circle_invite")
    .insert({ family_id: circle.familyId, token_hash: tokenHash, label, kind });
  if (error) {
    if (error.message.includes("Too many open invites")) {
      throw new UserFacingError("You have 10 open invites. Cancel one, or wait for someone to join.");
    }
    throw new Error("Could not create invite");
  }
  return token;
}

export async function listPendingInvites(circle: Circle): Promise<PendingInvite[]> {
  if (!circle.me.isParent) return [];
  const { data, error } = await (await db())
    .from("circle_invite")
    .select("id, label, kind, expires_at")
    .eq("family_id", circle.familyId)
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load invites");
  return (data as { id: string; label: string; kind: CircleKind; expires_at: string }[]).map((r) => ({
    id: r.id,
    label: r.label,
    kind: r.kind,
    expiresAt: new Date(r.expires_at),
  }));
}

export async function cancelInvite(circle: Circle, inviteId: string): Promise<void> {
  requireParent(circle);
  const { error } = await (await db()).from("circle_invite").delete().eq("id", inviteId).eq("family_id", circle.familyId);
  if (error) throw new Error("Could not cancel invite");
}

/** A parent removes someone from the circle. Their posts go with them. */
export async function removeFromCircle(circle: Circle, circleMemberId: string): Promise<void> {
  requireParent(circle);
  const { data, error } = await (await db())
    .from("circle_member")
    .delete()
    .eq("id", circleMemberId)
    .eq("family_id", circle.familyId)
    .select("id");
  if (error) throw new Error("Could not remove");
  if (!data?.length) throw new UserFacingError("They are no longer in the circle. Refresh the page.");
}

/** A circle member leaves. Their posts go with them. */
export async function leaveCircle(circle: Circle): Promise<void> {
  if (circle.me.isParent) throw new UserFacingError("Parents stay in their own family's circle.");
  const { error } = await (await db()).from("circle_member").delete().eq("id", circle.me.id);
  if (error) throw new Error("Could not leave the circle");
}

export type InvitePreview = { inviterName: string; label: string; kind: CircleKind };

export async function previewInvite(token: string): Promise<InvitePreview | null> {
  const { data, error } = await (await db()).rpc("circle_invite_preview", { p_token: token });
  if (error) throw new Error("Could not read the invite");
  const row = (data as { inviter_name: string; label: string; kind: CircleKind }[] | null)?.[0];
  return row ? { inviterName: row.inviter_name, label: row.label, kind: row.kind } : null;
}

export async function joinCircle(token: string, name: string): Promise<void> {
  const { error } = await (await db()).rpc("join_circle", { p_token: token, p_display_name: name });
  if (!error) return;
  const m = error.message;
  if (m.includes("already belong")) {
    throw new UserFacingError("This account already has its own family in Copaire. For now an account can be in one family.");
  }
  if (m.includes("already in a family circle")) throw new UserFacingError("You are already in a family circle.");
  if (m.includes("not valid")) {
    throw new UserFacingError("This invite has expired or was already used. Ask the parent for a new link.");
  }
  if (m.includes("full")) throw new UserFacingError("This family circle is full. Ask the parent to make room.");
  throw new Error("Could not join the circle");
}

/** A parent's household as a circle, for screens that start from the household. */
export function circleFromHousehold(h: { family: { id: string; timeZone: string }; me: { id: string; displayName: string } }): Circle {
  return {
    familyId: h.family.id,
    timeZone: h.family.timeZone,
    me: { id: h.me.id, name: h.me.displayName, kind: "parent", isParent: true },
  };
}

export type CirclePulse = { streak: number; members: number; postsToday: number };

/** The small circle card on Today. */
export async function getCirclePulse(circle: Circle): Promise<CirclePulse> {
  const view = await getCircleView(circle);
  return {
    streak: view.streak,
    members: view.people.filter((p) => !p.isParent).length,
    postsToday: view.posts.filter((p) => localDate(p.createdAt, circle.timeZone) === view.today).length,
  };
}
