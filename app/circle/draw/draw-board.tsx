"use client";

import { useActionState, useRef, useState, type PointerEvent } from "react";
import { postDrawingAction, type DrawState } from "@/app/actions/circle";
import { BOARD, PEN_COLORS, PEN_SIZES, strokePath, type Stroke } from "@/lib/circle";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

const COLOR_NAMES = ["Black", "Red", "Yellow", "Green", "Blue", "Purple", "Pink"];
const SIZE_NAMES = ["Thin", "Medium", "Thick"];

/** A simple drawing board. Strokes are saved as points, never as a picture file. */
export function DrawBoard({ prompt }: { prompt: string }) {
  const [state, action, pending] = useActionState<DrawState, FormData>(postDrawingAction, { error: null });
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [color, setColor] = useState<string>(PEN_COLORS[0]);
  const [size, setSize] = useState<number>(PEN_SIZES[1]);
  const [usePrompt, setUsePrompt] = useState(true);
  const svg = useRef<SVGSVGElement>(null);
  const drawing = useRef(false);

  function point(e: PointerEvent<SVGSVGElement>): [number, number] {
    const r = svg.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * BOARD), Math.round(((e.clientY - r.top) / r.height) * BOARD)];
  }

  function down(e: PointerEvent<SVGSVGElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const [x, y] = point(e);
    setStrokes((s) => [...s, { c: color, s: size, p: [x, y] }]);
  }

  function move(e: PointerEvent<SVGSVGElement>) {
    if (!drawing.current) return;
    const [x, y] = point(e);
    setStrokes((s) => {
      const last = s[s.length - 1];
      if (!last) return s;
      const px = last.p[last.p.length - 2];
      const py = last.p[last.p.length - 1];
      // Skip tiny moves to keep drawings small.
      if (Math.abs(x - px) + Math.abs(y - py) < 3) return s;
      return [...s.slice(0, -1), { ...last, p: [...last.p, x, y] }];
    });
  }

  function up() {
    drawing.current = false;
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <svg
        ref={svg}
        role="img"
        aria-label="Drawing board. Draw with your finger or a mouse."
        viewBox={`0 0 ${BOARD} ${BOARD}`}
        className="aspect-square w-full touch-none select-none rounded-3xl border-2 border-border bg-white"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={up}
      >
        {strokes.map((s, i) => (
          <path key={i} d={strokePath(s.p)} stroke={s.c} strokeWidth={s.s} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </svg>

      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Colour</legend>
        {PEN_COLORS.map((c, i) => (
          <button
            key={c}
            type="button"
            aria-label={COLOR_NAMES[i]}
            aria-pressed={color === c}
            onClick={() => setColor(c)}
            className={`h-11 w-11 rounded-full border-4 ${color === c ? "border-accent" : "border-surface"}`}
            style={{ backgroundColor: c }}
          />
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">Pen size</legend>
        {PEN_SIZES.map((s, i) => (
          <button
            key={s}
            type="button"
            aria-pressed={size === s}
            onClick={() => setSize(s)}
            className={`min-h-11 rounded-2xl border-2 px-3 text-sm font-bold ${size === s ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}
          >
            {SIZE_NAMES[i]}
          </button>
        ))}
        <span className="flex-1" />
        <Button type="button" variant="quiet" onClick={() => setStrokes((s) => s.slice(0, -1))} disabled={strokes.length === 0}>
          Undo
        </Button>
        <Button type="button" variant="quiet" onClick={() => setStrokes([])} disabled={strokes.length === 0}>
          Clear
        </Button>
      </fieldset>

      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={usePrompt} onChange={(e) => setUsePrompt(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
        <span>
          Answers today&apos;s idea: <span className="font-bold">{prompt}</span>
        </span>
      </label>

      <input type="hidden" name="drawing" value={JSON.stringify(strokes)} />
      <input type="hidden" name="prompt" value={usePrompt ? "1" : "0"} />
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      <Button type="submit" disabled={pending || strokes.length === 0}>
        {pending ? "Posting…" : "Post drawing"}
      </Button>
    </form>
  );
}
