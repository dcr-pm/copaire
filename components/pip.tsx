export type PipMood = "idle" | "happy" | "hello";

/**
 * Pip, the family's little helper. Pip reacts to what happens, never to who did it,
 * and is never sad. Pass a new `hopKey` to make Pip hop once.
 */
export function Pip({ mood = "idle", size = 56, hopKey = 0 }: { mood?: PipMood; size?: number; hopKey?: number }) {
  return (
    <span key={hopKey} className={`inline-block shrink-0 ${hopKey > 0 ? "pip-hop" : ""}`} aria-hidden="true">
      <svg className="pip-bob block" width={size} height={size * (128 / 120)} viewBox="0 0 120 128">
        <path d="M60 30c-2-12-12-18-22-14 8 1 14 6 16 14" fill="#3ba776" />
        <path d="M60 30c4-10 14-12 20-7-7 0-12 3-14 8" fill="#57c08e" />
        <circle cx="60" cy="74" r="44" fill="#ffb547" />
        <ellipse cx="60" cy="92" rx="26" ry="18" fill="#ffd48a" />
        {mood === "happy" ? (
          <path d="M40 68q5-6 10 0M70 68q5-6 10 0" stroke="#1e2233" strokeWidth="4" fill="none" strokeLinecap="round" />
        ) : (
          <>
            <circle cx="45" cy="68" r="6" fill="#1e2233" />
            <circle cx="75" cy="68" r="6" fill="#1e2233" />
            <circle cx="47" cy="66" r="2" fill="#fff" />
            <circle cx="77" cy="66" r="2" fill="#fff" />
          </>
        )}
        <circle cx="36" cy="82" r="7" fill="#ff7a59" opacity=".45" />
        <circle cx="84" cy="82" r="7" fill="#ff7a59" opacity=".45" />
        {mood === "happy" ? (
          <path d="M48 82q12 14 24 0z" fill="#1e2233" />
        ) : (
          <path d="M50 84q10 9 20 0" stroke="#1e2233" strokeWidth="4" fill="none" strokeLinecap="round" />
        )}
        {mood === "hello" ? <ellipse cx="108" cy="58" rx="9" ry="12" fill="#ffb547" /> : null}
      </svg>
    </span>
  );
}
