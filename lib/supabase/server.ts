import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv, SupabaseNotConfiguredError } from "./env";

/** A Supabase client for server components and server actions. Create one per request. */
export async function createClient() {
  // Read the request first, so pages that need it are rendered per request rather than at build time.
  const cookieStore = await cookies();
  const env = supabaseEnv();
  if (!env) throw new SupabaseNotConfiguredError();
  return createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a server component, where cookies are read-only. The proxy refreshes them.
        }
      },
    },
  });
}
