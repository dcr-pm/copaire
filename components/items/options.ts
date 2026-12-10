import type { Household } from "@/lib/data/types";

/** Parents for a "Who is responsible" choice, with you first. */
export function parentOptions(household: Household): { id: string; label: string }[] {
  return [...household.members]
    .sort((a, b) => Number(b.isMe) - Number(a.isMe))
    .map((m) => ({ id: m.id, label: m.isMe ? `Me (${m.displayName})` : m.displayName }));
}

/** A path on this site to go back to, from an address parameter. */
export function safeReturnPath(raw: unknown, fallback: string): string {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v : fallback;
}
