/** A ring that fills as the family works toward its weekly goal. */
export function GoalRing({
  progress,
  size = 52,
  children,
}: {
  progress: number;
  size?: number;
  children?: React.ReactNode;
}) {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  const inner = Math.round(size * 0.78);
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(var(--accent) ${pct}%, var(--border) ${pct}% 100%)`,
      }}
      aria-hidden="true"
    >
      <div
        className="flex flex-col items-center justify-center rounded-full bg-surface text-center"
        style={{ width: inner, height: inner }}
      >
        {children ?? <span className="text-xs font-extrabold">{pct}%</span>}
      </div>
    </div>
  );
}
