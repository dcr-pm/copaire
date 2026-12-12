"use client";

import { useActionState, useState } from "react";
import { addItem, saveItem, type ItemFormState } from "@/app/actions/items";
import { CATEGORIES } from "@/lib/categories";
import { WEEKDAYS, type Weekday } from "@/lib/recurrence";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export type ItemFormValues = {
  category: string;
  title: string;
  childIds: string[];
  date: string;
  time: string;
  responsible: string;
  note: string;
  repeats: boolean;
  /** Days ticked when "Every week" is chosen. */
  repeatDays: Weekday[];
  until: string;
};

/**
 * Add or change an item. For an occurrence of a repeating item, the person first
 * chooses "This one only" or "This and following ones"; repeat days can only change for the latter.
 */
export function ItemForm({
  mode,
  occurrenceKey,
  isSeries = false,
  values,
  kids,
  parents,
  returnTo,
}: {
  mode: "add" | "edit";
  occurrenceKey?: string;
  isSeries?: boolean;
  values: ItemFormValues;
  kids: { id: string; name: string }[];
  parents: { id: string; label: string }[];
  returnTo: string;
}) {
  const [state, action, pending] = useActionState<ItemFormState, FormData>(mode === "add" ? addItem : saveItem, {
    error: null,
  });
  const [scope, setScope] = useState<"one" | "future">("one");
  const [repeat, setRepeat] = useState(values.repeats);
  const canRepeat = !isSeries || scope === "future";

  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="returnTo" value={returnTo} />
      {occurrenceKey ? <input type="hidden" name="key" value={occurrenceKey} /> : null}
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}

      {isSeries ? (
        <fieldset className="flex flex-col gap-2 rounded-3xl bg-sun-soft p-4">
          <legend className="sr-only">Which ones to change</legend>
          <p className="font-bold">This item repeats. Change:</p>
          <div className="grid grid-cols-2 gap-2">
            <Chip type="radio" name="scope" value="one" checked={scope === "one"} onChange={() => setScope("one")}>
              This one only
            </Chip>
            <Chip type="radio" name="scope" value="future" checked={scope === "future"} onChange={() => setScope("future")}>
              This and following ones
            </Chip>
          </div>
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-bold">What</legend>
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((c) => (
            <Chip key={c.key} type="radio" name="category" value={c.key} defaultChecked={c.key === values.category} required>
              {c.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <Field label="Name (optional)" hint="For example, Swimming or Dentist.">
        <Input name="title" maxLength={80} autoComplete="off" defaultValue={values.title} />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-bold">For</legend>
        <div className="flex flex-wrap gap-2">
          {kids.map((k) => (
            <Chip
              key={k.id}
              type="checkbox"
              name="child"
              value={k.id}
              defaultChecked={values.childIds.includes(k.id) || (mode === "add" && kids.length === 1)}
            >
              {k.name}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field label={repeat && canRepeat ? "Starts on" : "Date"}>
          <Input name="date" type="date" defaultValue={values.date} required />
        </Field>
        <Field label="Time">
          <Input name="time" type="time" defaultValue={values.time} required />
        </Field>
      </div>

      {canRepeat ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1.5 font-bold">Repeat</legend>
          <div className="grid grid-cols-2 gap-2">
            <Chip type="radio" name="repeat" value="none" checked={!repeat} onChange={() => setRepeat(false)}>
              Just once
            </Chip>
            <Chip type="radio" name="repeat" value="weekly" checked={repeat} onChange={() => setRepeat(true)}>
              Every week
            </Chip>
          </div>
          {repeat ? (
            <>
              <div className="grid grid-cols-7 gap-1" role="group" aria-label="Repeat on">
                {WEEKDAYS.map((d) => (
                  <label key={d.code} className="cursor-pointer">
                    <input
                      type="checkbox"
                      name="day"
                      value={d.code}
                      defaultChecked={values.repeatDays.includes(d.code)}
                      aria-label={d.long}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className="flex min-h-12 items-center justify-center rounded-2xl border-2 border-border bg-surface text-sm font-bold peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-accent"
                    >
                      {d.short.slice(0, 2)}
                    </span>
                  </label>
                ))}
              </div>
              <Field label="Last one (optional)" hint="Leave empty to keep repeating.">
                <Input name="until" type="date" defaultValue={values.until} />
              </Field>
            </>
          ) : null}
        </fieldset>
      ) : (
        <input type="hidden" name="repeat" value="none" />
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-bold">Who is responsible</legend>
        <div className="flex flex-col gap-2">
          {parents.map((p) => (
            <Chip key={p.id} type="radio" name="responsible" value={p.id} defaultChecked={p.id === values.responsible}>
              {p.label}
            </Chip>
          ))}
          <Chip type="radio" name="responsible" value="none" defaultChecked={values.responsible === "none"}>
            Unassigned
          </Chip>
        </div>
      </fieldset>

      <Field label="Note (optional)">
        <Textarea name="note" maxLength={500} defaultValue={values.note} />
      </Field>

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : mode === "add" ? "Save item" : "Save changes"}
      </Button>
    </form>
  );
}
