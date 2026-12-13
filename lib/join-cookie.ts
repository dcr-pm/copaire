import "server-only";
import { cookies, headers } from "next/headers";

/** Remembers an invite link while someone signs in, so they come back to it. Holds the token for a day. */
const JOIN_COOKIE = "copaire_join";
const TOKEN = /^[A-Za-z0-9_-]{20,100}$/;

export function isJoinToken(value: string): boolean {
  return TOKEN.test(value);
}

/** Call from a server action only. */
export async function rememberJoin(token: string): Promise<void> {
  if (!isJoinToken(token)) return;
  (await cookies()).set(JOIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Secure on the live site (https). Local previews run on plain http.
    secure: (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

/** Call from a server action only. */
export async function forgetJoin(): Promise<void> {
  (await cookies()).delete(JOIN_COOKIE);
}

export async function pendingJoin(): Promise<string | null> {
  const token = (await cookies()).get(JOIN_COOKIE)?.value ?? null;
  return token && isJoinToken(token) ? token : null;
}
