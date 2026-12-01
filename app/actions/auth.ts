"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseEmail } from "@/lib/validation";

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

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
