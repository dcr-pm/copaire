/** Supabase settings from the environment, or null when they have not been set yet. */
export function supabaseEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Supabase calls this key "publishable" (new) or "anon" (legacy). Accept either name.
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  }
}

/**
 * Testing aid: lets people try the app without an email, using a Supabase guest
 * (anonymous) account. Off unless ALLOW_GUEST_SIGN_IN is "true". Turn off before real families use it.
 */
export function guestSignInEnabled(): boolean {
  return process.env.ALLOW_GUEST_SIGN_IN === "true";
}
