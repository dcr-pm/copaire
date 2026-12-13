"use client";

import { useEffect, useId, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { CountUp } from "@/components/count-up";

const BLOOMS = ["#ff8fa3", "#ffd166", "#9ad0ff", "#c7a6ff", "#ff9f6b", "#57c08e"];

/**
 * The parent's flower jar. It fills towards the next thing they're aiming for and
 * empties a little when they claim something, never below the bottom.
 */
export function Jar({ fill, flowers, size = 112 }: { fill: number; flowers: number; size?: number }) {
  const f = Math.max(0, Math.min(1, fill));
  // Jar inside runs from y=30 to y=118.
  const top = 118 - 88 * f;
  const heads = Math.min(flowers, 14);
  const clip = `jar-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg width={size} height={(size * 128) / 104} viewBox="0 0 104 128" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <path d="M22 30h60v6c10 6 14 16 14 28v42c0 8-6 14-14 14H22c-8 0-14-6-14-14V64c0-12 4-22 14-28z" />
        </clipPath>
      </defs>
      <rect x="26" y="8" width="52" height="14" rx="5" fill="var(--sun)" />
      <rect x="22" y="20" width="60" height="10" rx="4" fill="var(--sun)" opacity=".7" />
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="0" width="104" height="128" fill="var(--accent-soft)" />
        <rect
          x="0"
          y={top}
          width="104"
          height={128 - top}
          fill="var(--leaf)"
          opacity=".28"
          className="transition-[y,height] duration-1000"
        />
        {Array.from({ length: heads }, (_, i) => {
          const col = i % 4;
          const row = Math.floor(i / 4);
          const cy = 110 - row * 16;
          if (cy < top + 6) return null;
          return (
            <circle
              key={i}
              className="flower-pop"
              cx={26 + col * 17 + (row % 2) * 8}
              cy={cy}
              r="6.5"
              fill={BLOOMS[i % BLOOMS.length]}
              style={{ animationDelay: `${i * 50}ms` }}
            />
          );
        })}
      </g>
      <path
        d="M22 30h60v6c10 6 14 16 14 28v42c0 8-6 14-14 14H22c-8 0-14-6-14-14V64c0-12 4-22 14-28z"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="3"
      />
      <path d="M20 58c0-8 3-14 8-17" stroke="#fff" strokeOpacity=".6" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** The jar's number, counting up on arrival. Screen readers get the plain number. */
export function JarCount({ value }: { value: number }) {
  return (
    <>
      <span aria-hidden="true">
        <CountUp value={value} />
      </span>
      <span className="sr-only">{value}</span>
    </>
  );
}

const CONFETTI = ["#ff8fa3", "#ffd166", "#9ad0ff", "#c7a6ff", "#57c08e", "#ff9f6b", "#4fc2bc"];

/** A full-screen moment after claiming a reward. Tap anywhere to carry on. */
export function Celebration({ title, onClose }: { title: string; onClose?: () => void }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const close = () => {
    setOpen(false);
    onClose?.();
  };
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="celebrate-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-foreground/40 p-5 backdrop-blur-sm"
      onClick={close}
    >
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden" aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => {
          const angle = (i / 28) * Math.PI * 2;
          const dist = 140 + (i % 5) * 30;
          return (
            <span
              key={i}
              className="confetti absolute block h-3 w-2 rounded-sm"
              style={
                {
                  backgroundColor: CONFETTI[i % CONFETTI.length],
                  "--dx": `${Math.round(Math.cos(angle) * dist)}px`,
                  "--dy": `${Math.round(Math.sin(angle) * dist + 60)}px`,
                  animationDelay: `${(i % 6) * 40}ms`,
                } as React.CSSProperties
              }
            />
          );
        })}
      </div>
      <div
        className="pop-in relative flex w-full max-w-sm flex-col items-center gap-3 rounded-3xl bg-surface p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <Trophy />
        <p className="text-sm font-bold text-goal">Reward claimed</p>
        <h2 id="celebrate-title" className="text-2xl leading-tight">
          {title}
        </h2>
        <p className="text-muted">Earned with the care you give. The other parent can see what you earned and say thanks.</p>
        <button type="button" autoFocus className={buttonClass("primary", "w-full")} onClick={close}>
          Back to my rewards
        </button>
      </div>
    </div>
  );
}

export function Trophy({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="badge-shine">
      <circle cx="32" cy="30" r="28" fill="var(--sun-soft)" />
      <path d="M20 14h24v10c0 8-5 14-12 14s-12-6-12-14z" fill="var(--sun)" />
      <path d="M20 17h-6c0 7 3 11 8 12M44 17h6c0 7-3 11-8 12" stroke="var(--sun)" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M29 37h6v7h-6z" fill="var(--sun)" />
      <rect x="22" y="44" width="20" height="6" rx="2" fill="var(--accent)" />
      <path d="M32 19l2 4.2 4.6.6-3.3 3.2.8 4.5L32 29.3l-4.1 2.2.8-4.5-3.3-3.2 4.6-.6z" fill="#fff" opacity=".85" />
    </svg>
  );
}

/**
 * What just happened on the rewards screen: a celebration for a claim, or a short note.
 * Drops the note from the address so a refresh doesn't repeat it.
 */
export function RewardFlash({ message, claimed }: { message: string | null; claimed: string | null }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    window.history.replaceState(null, "", "/rewards");
    if (claimed) return;
    const t = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(t);
  }, [claimed]);
  if (claimed) return <Celebration title={claimed} />;
  if (!message || !visible) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-20 mx-auto max-w-md px-4">
      <p role="status" className="toast-in rounded-2xl bg-foreground px-4 py-3 font-medium text-background shadow-lg">
        {message}
      </p>
    </div>
  );
}
