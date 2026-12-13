"use client";

import { useActionState } from "react";
import { createPlanAction, type PlanFormState } from "@/app/actions/plans";
import { CARE_PATTERNS, type PlanKind } from "@/lib/planners";
import { addDays } from "@/lib/time";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

type Parent = { id: string; name: string; me: boolean };

const NAMES: Record<PlanKind, string> = {
  holiday: "Christmas holidays",
  school: "Back to school",
  summer: "Summer",
  care: "Care schedule",
};

export function PlanForm({
  kind,
  today,
  parents,
  kids,
}: {
  kind: PlanKind;
  today: string;
  parents: Parent[];
  kids: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<PlanFormState, FormData>(createPlanAction, { error: null });
  const solo = parents.length < 2;
  return (
    <form action={action} className="flex flex-col gap-4" aria-busy={pending}>
      <input type="hidden" name="kind" value={kind} />
      <fieldset disabled={pending} className="flex flex-col gap-4 rounded-3xl bg-surface p-4">
        <Field label="Name" hint="Shown on the calendar and on the link you send.">
          <Input name="name" maxLength={40} defaultValue={NAMES[kind]} />
        </Field>

        {kind === "school" ? (
          <>
            <Field label="First day of school">
              <Input type="date" name="start" required defaultValue={addDays(today, 14)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Drop-off">
                <Input type="time" name="time" required defaultValue="08:30" />
              </Field>
              <Field label="Pick-up">
                <Input type="time" name="pickUpTime" required defaultValue="15:15" />
              </Field>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Starts">
                <Input type="date" name="start" required defaultValue={today} />
              </Field>
              <Field label="Ends">
                <Input type="date" name="end" required defaultValue={addDays(today, kind === "care" ? 55 : 14)} />
              </Field>
            </div>
            {kind === "holiday" ? (
              <Field label="Handover day (optional)" hint="The day the children move to the other parent.">
                <Input type="date" name="handover" defaultValue={addDays(today, 7)} />
              </Field>
            ) : null}
            {kind === "summer" ? (
              <fieldset className="flex flex-col gap-1.5">
                <legend className="mb-1.5 font-bold">Handoffs every</legend>
                <div className="flex flex-wrap gap-2">
                  <Chip type="radio" name="every" value="1" defaultChecked>
                    Week
                  </Chip>
                  <Chip type="radio" name="every" value="2">
                    Two weeks
                  </Chip>
                </div>
              </fieldset>
            ) : null}
            {kind === "care" ? (
              <fieldset className="flex flex-col gap-1.5">
                <legend className="mb-1.5 font-bold">Pattern</legend>
                <div className="flex flex-wrap gap-2">
                  {CARE_PATTERNS.map((p, i) => (
                    <Chip key={p.key} type="radio" name="pattern" value={p.key} defaultChecked={i === 0}>
                      {p.label}
                    </Chip>
                  ))}
                </div>
                <span className="text-sm text-muted">The start date counts as day one of the pattern.</span>
              </fieldset>
            ) : null}
            <Field label="Handover time">
              <Input type="time" name="time" required defaultValue={kind === "holiday" ? "10:00" : "17:00"} />
            </Field>
          </>
        )}

        {solo ? null : (
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 font-bold">{kind === "school" ? "Who does the drop-off?" : "Who has the children first?"}</legend>
            <div className="flex flex-wrap gap-2">
              {parents.map((p) => (
                <Chip key={p.id} type="radio" name="first" value={p.id} defaultChecked={p.me}>
                  {p.name}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 font-bold">Children</legend>
          <div className="flex flex-wrap gap-2">
            {kids.map((k) => (
              <Chip key={k.id} type="checkbox" name="child" value={k.id} defaultChecked>
                {k.name}
              </Chip>
            ))}
          </div>
        </fieldset>
      </fieldset>

      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Making the plan…" : "Make the plan"}
      </Button>
      <p className="text-sm text-muted">
        It adds ordinary items to your calendar. Change or delete any of them later, or delete the whole plan.
        {solo ? " Add the other parent's name under Family to split handovers between you." : ""}
      </p>
    </form>
  );
}
