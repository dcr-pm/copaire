import { UserFacingError } from "@/lib/data/types";

export type ActionResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const FALLBACK = "Something went wrong on our side. Check your connection and try again.";

/** Runs a server action body and turns failures into a message safe to show. */
export async function attempt<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    if (e instanceof UserFacingError) return { ok: false, error: e.message };
    // Log only the error type, never names, notes or titles.
    console.error("Action failed:", e instanceof Error ? e.message : "unknown error");
    return { ok: false, error: FALLBACK };
  }
}
