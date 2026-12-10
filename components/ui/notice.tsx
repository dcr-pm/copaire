import type { ReactNode } from "react";

/** An inline message. Use tone="error" for things that went wrong. */
export function Notice({ tone = "info", children }: { tone?: "info" | "error"; children: ReactNode }) {
  const cls =
    tone === "error"
      ? "border-danger/40 text-danger"
      : "border-border text-foreground";
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-2xl border-2 bg-surface px-4 py-3 ${cls}`}>
      {children}
    </p>
  );
}
