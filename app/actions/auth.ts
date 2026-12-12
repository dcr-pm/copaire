"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { guestSignInEnabled } from "@/lib/supabase/env";
import { parseEmail, parseSignInCode } from "@/lib/validation";

export type SignInState = { status: "idle" } | { status: "sent"; email: string } | { status: "error"; error: string };

export async function sendMagicLink(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = parseEmail(formData.get("email"));
  if (!parsed.ok) return { status: "error", error: parsed.error };

  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.value,
      options: { emailRedirectTo: `${origin}/auth/confirm`, shouldCreateUser: true },
    });
    if (error) {
      if (error.status === 429) {
        return { status: "error", error: "Too many sign-in emails were sent. Wait a few minutes, then try again." };
      }
      console.error("Magic link failed:", error.status);
      return { status: "error", error: "We could not send the email. Check the address and try again." };
    }
  } catch {
    return { status: "error", error: "Sign-in is not available right now. Try again in a few minutes." };
  }
  return { status: "sent", email: parsed.value };
}

export type CodeState = { error: string | null };

/**
 * Signs in with the code from the sign-in email instead of the link.
 * Needed on iPhone when Copaire is opened from the home screen: there the link opens in Safari,
 * which keeps its own sign-in, separate from the installed app.
 */
export async function verifySignInCode(_prev: CodeState, formData: FormData): Promise<CodeState> {
  const email = parseEmail(formData.get("email"));
  if (!email.ok) return { error: email.error };
  const code = parseSignInCode(formData.get("code"));
  if (!code.ok) return { error: code.error };

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ email: email.value, token: code.value, type: "email" });
    if (error) {
      if (error.status === 429) return { error: "Too many tries. Wait a few minutes, then try again." };
      return { error: "That code did not work. It may have expired. Check it, or send a new email." };
    }
  } catch {
    return { error: "Sign-in is not available right now. Try again in a few minutes." };
  }
  redirect("/today");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export type GuestState = { error: string | null };

/** Testing aid: signs this browser in as a guest, with no email. */
export async function signInAsGuest(): Promise<GuestState> {
  if (!guestSignInEnabled()) {
    return { error: "Trying without email is switched off. Sign in with your email instead." };
  }
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInAnonymously();
    if (error) {
      console.error("Guest sign-in failed:", error.status);
      if (error.status === 429) return { error: "Too many people tried at once. Wait a few minutes, then try again." };
      return { error: "Trying without email is not available right now. Sign in with your email instead." };
    }
  } catch {
    return { error: "Sign-in is not available right now. Try again in a few minutes." };
  }
  redirect("/setup");
}
