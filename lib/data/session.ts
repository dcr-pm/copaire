import "server-only";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** The signed-in user's id and a database client, or null when signed out. */
export async function getSession() {
  // Family data is always read live, per request, and never cached on the server.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  return { supabase, userId: String(userId) };
}
