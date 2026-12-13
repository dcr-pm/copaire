"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { drawingPrompt, parseChallenge, parseCircleName, parseDrawing, parseInvite, parsePost } from "@/lib/circle";
import {
  addDrawing,
  addPost,
  cancelInvite,
  checkIn,
  createInvite,
  deletePost,
  joinCircle,
  leaveCircle,
  removeFromCircle,
  requireCircle,
  setChallenge,
  waterGarden,
} from "@/lib/data/circle";
import { UserFacingError } from "@/lib/data/types";
import { forgetJoin, rememberJoin } from "@/lib/join-cookie";
import { localDate } from "@/lib/time";
import { attempt } from "./result";

export type CircleFormState = { error: string | null; saved: string | null; key: number };


/** One action for the circle screen. The submit button's value says what to do. */
export async function circleAction(_prev: CircleFormState, formData: FormData): Promise<CircleFormState> {
  const [op, id] = String(formData.get("op") ?? "").split(":");
  const result = await attempt(async () => {
    const circle = await requireCircle();
    switch (op) {
      case "post": {
        const body = parsePost(formData.get("body"));
        if (!body.ok) throw new UserFacingError(body.error);
        await addPost(circle, body.value);
        return "Posted to the circle.";
      }
      case "delete-post":
        await deletePost(circle, id);
        return "Post deleted.";
      case "water":
        await waterGarden(circle);
        return "You watered the garden. It counts once today's care is logged.";
      case "challenge": {
        const c = parseChallenge({ title: formData.get("title"), days: formData.get("days") });
        if (!c.ok) throw new UserFacingError(c.error);
        await setChallenge(circle, c.value.title, c.value.days);
        return "Challenge saved for this week.";
      }
      case "check-in":
        await checkIn(circle, id);
        return "Checked in. Nice work, team.";
      case "cancel-invite":
        await cancelInvite(circle, id);
        return "Invite cancelled. The link no longer works.";
      case "remove":
        await removeFromCircle(circle, id);
        return "Removed from the circle.";
      default:
        throw new UserFacingError("Something went wrong. Refresh the page and try again.");
    }
  });
  refresh();
  return result.ok ? { error: null, saved: result.value, key: Date.now() } : { error: result.error, saved: null, key: Date.now() };
}

export type InviteState = { error: string | null; link: string | null; label: string | null };

export async function createInviteAction(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const result = await attempt(async () => {
    const circle = await requireCircle();
    const parsed = parseInvite({ name: formData.get("name"), kind: formData.get("kind") });
    if (!parsed.ok) throw new UserFacingError(parsed.error);
    const token = await createInvite(circle, parsed.value.label, parsed.value.kind);
    const h = await headers();
    const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
    return { link: `${origin}/join/${token}`, label: parsed.value.label };
  });
  refresh();
  return result.ok ? { error: null, ...result.value } : { error: result.error, link: null, label: null };
}

export type DrawState = { error: string | null };

export async function postDrawingAction(_prev: DrawState, formData: FormData): Promise<DrawState> {
  const result = await attempt(async () => {
    const circle = await requireCircle();
    const drawing = parseDrawing(formData.get("drawing"));
    if (!drawing.ok) throw new UserFacingError(drawing.error);
    const prompt = formData.get("prompt") === "1" ? drawingPrompt(localDate(new Date(), circle.timeZone)) : null;
    await addDrawing(circle, drawing.value, prompt);
  });
  if (!result.ok) return { error: result.error };
  redirect("/circle?drawn=1");
}

export async function leaveCircleAction(): Promise<void> {
  const circle = await requireCircle();
  await leaveCircle(circle);
  redirect("/circle/left");
}

/** Signed out on an invite link: remember the invite, then sign in. */
export async function startJoinAction(formData: FormData): Promise<void> {
  await rememberJoin(String(formData.get("token") ?? ""));
  redirect("/sign-in");
}

export type JoinState = { error: string | null };

export async function joinCircleAction(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const result = await attempt(async () => {
    const name = parseCircleName(formData.get("name"));
    if (!name.ok) throw new UserFacingError(name.error);
    await joinCircle(String(formData.get("token") ?? ""), name.value);
  });
  if (!result.ok) return { error: result.error };
  await forgetJoin();
  redirect("/circle?joined=1");
}

/** Not joining after all: forget the invite and set up your own family instead. */
export async function skipJoinAction(): Promise<void> {
  await forgetJoin();
  redirect("/setup");
}
