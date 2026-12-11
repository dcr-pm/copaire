"use client";

import { useActionState } from "react";
import { saveGameSettingsAction, type GameFormState } from "@/app/actions/game";
import { CompetitionToggle } from "@/app/scores/competition-toggle";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

/** Family > Game settings (FAM-3, FAM-4). */
export function GameSettingsForm({
  weeklyGoal,
  lateWindowMinutes,
  demeritsOn,
  myCompetition,
  other,
  mySplit,
}: {
  weeklyGoal: number;
  lateWindowMinutes: number;
  demeritsOn: boolean;
  myCompetition: boolean;
  other: { name: string; state: string } | null;
  /** Your share of shared expenses. */
  mySplit: number;
}) {
  const [state, action, pending] = useActionState<GameFormState, FormData>(saveGameSettingsAction, {
    error: null,
    saved: null,
  });

  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-surface p-5" aria-labelledby="game-heading">
      <h2 id="game-heading" className="text-lg">
        Game settings
      </h2>

      <div className="flex flex-col gap-2">
        <p className="font-bold">Friendly competition</p>
        <p className="text-sm text-muted">
          You: {myCompetition ? "on" : "off"}
          {other ? ` · ${other.name}: ${other.state}` : ""}. Head-to-head shows only while you both have it on.
        </p>
        <CompetitionToggle on={myCompetition} />
      </div>

      <form action={action} className="flex flex-col gap-4 border-t border-border pt-4" aria-busy={pending}>
        {state.error ? <Notice tone="error">{state.error}</Notice> : null}
        {state.saved ? <Notice>{state.saved}</Notice> : null}

        <label className="flex flex-col gap-1.5">
          <span className="font-bold">Weekly family goal</span>
          <span className="text-sm text-muted">Things done together each week, by anyone.</span>
          <Input name="weeklyGoal" type="number" inputMode="numeric" min={1} max={500} defaultValue={weeklyGoal} required />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="flex flex-col">
            <span className="font-bold">Demerits for running late</span>
            <span className="text-sm text-muted">Only in head-to-head.</span>
          </span>
          <input type="checkbox" name="demeritsOn" defaultChecked={demeritsOn} className="h-6 w-6 accent-[var(--accent)]" />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-bold">Counts as late after</legend>
          <div className="grid grid-cols-3 gap-2">
            {[5, 10, 15].map((m) => (
              <Chip key={m} type="radio" name="lateWindowMinutes" value={m} defaultChecked={m === lateWindowMinutes}>
                {m} min
              </Chip>
            ))}
          </div>
        </fieldset>

        {other ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-bold">Split shared expenses</legend>
            <p className="text-sm text-muted">A change applies to expenses logged from now on.</p>
            <div className="flex flex-col gap-2">
              {[50, 60, 40].map((pct) => (
                <Chip key={pct} type="radio" name="split" value={pct} defaultChecked={pct === mySplit}>
                  {pct === 50 ? "50/50" : `You ${pct} · ${other.name} ${100 - pct}`}
                </Chip>
              ))}
            </div>
          </fieldset>
        ) : null}

        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save game settings"}
        </Button>
      </form>

      <p className="text-sm text-muted">
        The effort log stays a plain record. XP, points, awards and demerits live only in the game layer and never appear
        in the log, its download or the weekly recap.
      </p>
    </section>
  );
}
