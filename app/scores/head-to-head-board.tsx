import { awardWho, demeritTitle, leaderLine, recordLine } from "@/lib/h2h";
import type { getHeadToHead } from "@/lib/data/h2h";
import type { Household, Member } from "@/lib/data/types";
import { initials } from "@/lib/data/money-view";
import { formatLocalDate, formatTime, localDate } from "@/lib/time";
import { MedalIcon } from "@/components/ui/icons";
import { CompetitionToggle } from "./competition-toggle";

const ME = "bg-accent";
const THEM = "bg-[#b4540a]";

/** The head-to-head scoreboard (H2H-3, H2H-4, AWD-1, DEM-3). Words stay warm and factual. */
export function HeadToHeadBoard({
  household,
  other,
  v,
}: {
  household: Household;
  other: Member;
  v: Awaited<ReturnType<typeof getHeadToHead>>;
}) {
  const tz = household.family.timeZone;
  const name = other.displayName;
  const lead = leaderLine(v.leader, name);

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-3xl bg-[#1e2233] p-5 text-white" aria-label="This week">
        <div className="flex justify-between gap-2 text-xs font-bold text-white/70">
          <span>Week of {formatLocalDate(v.week, { month: "short", day: "numeric" })}</span>
          <span>{recordLine(v.record, name)}</span>
        </div>
        <div className="flex items-center justify-between">
          {(
            [
              ["You", household.me.displayName, v.points.me, ME, v.leader === "me"],
              [name, name, v.points.other, THEM, v.leader === "other"],
            ] as const
          ).map(([label, n, pts, colour, leads], idx) => (
            <div key={idx} className={`flex w-28 flex-col items-center gap-1.5 ${idx === 1 ? "order-3" : ""}`}>
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-full font-display text-xl font-semibold ${colour} ${leads ? "ring-3 ring-sun" : ""}`}
                aria-hidden="true"
              >
                {initials(n)}
              </span>
              <span className="font-display text-3xl font-semibold leading-none">{pts}</span>
              <span className="text-xs text-white/70">{label} · points</span>
            </div>
          ))}
          <p className="order-2 text-center text-sm font-extrabold text-sun">{lead}</p>
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-surface p-4" aria-label="Side by side">
        {v.stats.map((s) => {
          const total = s.meValue + s.otherValue;
          const mine = total === 0 ? 50 : (Math.max(0, s.meValue) / Math.max(1, Math.max(0, s.meValue) + Math.max(0, s.otherValue))) * 100;
          return (
            <div key={s.label}>
              <div className="mb-1.5 flex justify-between text-sm">
                <span className="font-extrabold text-accent">{s.me}</span>
                <span className="font-bold text-muted">{s.label}</span>
                <span className="font-extrabold text-[#b4540a]">{s.other}</span>
              </div>
              <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                <span className={`${ME} h-full`} style={{ width: `${mine}%` }} />
                <span className={`${THEM} h-full flex-1`} />
              </div>
            </div>
          );
        })}
      </section>

      <h2 className="text-xl">Awards this week</h2>
      <ul className="grid grid-cols-2 gap-2.5">
        {v.awards.map((a) => (
          <li key={a.key} className="flex flex-col gap-1 rounded-3xl bg-surface p-4">
            <MedalIcon className={`h-7 w-7 ${a.winners.length ? "text-sun" : "text-muted"}`} />
            <span className="font-extrabold">{a.title}</span>
            <span className="text-sm font-extrabold">{awardWho(a.winners, name)}</span>
            <span className="text-xs text-muted">{a.detail}</span>
          </li>
        ))}
      </ul>

      {household.family.demeritsOn ? (
        <section className="flex flex-col gap-2" aria-labelledby="demerits-heading">
          <div className="flex items-baseline justify-between">
            <h2 id="demerits-heading" className="text-xl">
              Demerits
            </h2>
            <span className="text-xs font-bold text-muted">Late after {household.family.lateWindowMinutes} min · −5 each</span>
          </div>
          {v.demerits.length === 0 ? (
            <p className="text-sm text-muted">Nothing late this week.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {v.demerits.map((d, i) => (
                <li key={i} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3">
                  <span className="flex flex-1 flex-col">
                    <span className="font-extrabold">{demeritTitle(d, d.side === "me" ? "you" : name)}</span>
                    <span className="text-sm text-muted">
                      {formatLocalDate(localDate(d.doneAt, tz), { weekday: "short" })} · marked done {d.minutesLate} min after{" "}
                      {formatTime(d.scheduledFor, tz)}
                    </span>
                  </span>
                  <span className="font-display text-lg font-semibold text-danger">−5</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <p className="text-sm text-muted">
        Head-to-head is just for fun. It never appears in the effort log, its download, the weekly recap or Family week.
      </p>
      <CompetitionToggle on variant="link" />
    </div>
  );
}
