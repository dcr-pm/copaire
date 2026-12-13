import type { PlanKind } from "@/lib/planners";

const TONES: Record<PlanKind, string> = {
  holiday: "bg-sun-soft text-on-sun",
  school: "bg-goal-soft text-goal",
  summer: "bg-accent-soft text-accent",
  care: "bg-surface text-accent ring-2 ring-accent-soft",
};

/** A small picture for each kind of plan. Decorative. */
export function PlanGlyph({ kind, size = 44 }: { kind: PlanKind; size?: number }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-2xl ${TONES[kind]}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {kind === "holiday" ? (
          <>
            <path d="M12 3v18M5 8l7-5 7 5" />
            <path d="M7 21h10" />
            <circle cx="12" cy="12" r="2" fill="currentColor" />
          </>
        ) : kind === "school" ? (
          <>
            <path d="M4 7l8-4 8 4-8 4z" />
            <path d="M8 9v5c0 1.5 2 3 4 3s4-1.5 4-3V9" />
          </>
        ) : kind === "summer" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" />
          </>
        ) : (
          <>
            <path d="M3 10l5-5 5 5" />
            <path d="M5 8v10h6" />
            <path d="M14 14h7M18 11l3 3-3 3" />
          </>
        )}
      </svg>
    </span>
  );
}
