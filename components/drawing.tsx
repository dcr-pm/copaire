import { BOARD, strokePath, type Stroke } from "@/lib/circle";

/** A drawing from the circle feed. Strokes only: no images are stored or loaded. */
export function DrawingView({ strokes, label }: { strokes: Stroke[]; label: string }) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${BOARD} ${BOARD}`}
      className="aspect-square w-full rounded-2xl border-2 border-border bg-white"
    >
      {strokes.map((s, i) => (
        <path key={i} d={strokePath(s.p)} stroke={s.c} strokeWidth={s.s} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
