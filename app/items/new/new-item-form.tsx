"use client";

import { useActionState } from "react";
import { addItem, type NewItemState } from "@/app/actions/items";
import { CATEGORIES } from "@/lib/categories";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function NewItemForm({
  kids,
  parents,
  myId,
  defaultDate,
  defaultTime,
}: {
  kids: { id: string; name: string }[];
  parents: { id: string; label: string }[];
  myId: string;
  defaultDate: string;
  defaultTime: string;
}) {
  const [state, action, pending] = useActionState<NewItemState, FormData>(addItem, { error: null });

  return (
    <form action={action} className="flex flex-col gap-6">
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-medium">What</legend>
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((c, i) => (
            <Chip key={c.key} type="radio" name="category" value={c.key} defaultChecked={i === 0} required>
              {c.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <Field label="Name (optional)" hint="For example, Swimming or Dentist.">
        <Input name="title" maxLength={80} autoComplete="off" />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-medium">For</legend>
        <div className="flex flex-wrap gap-2">
          {kids.map((k) => (
            <Chip key={k.id} type="checkbox" name="child" value={k.id} defaultChecked={kids.length === 1}>
              {k.name}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          <Input name="date" type="date" defaultValue={defaultDate} required />
        </Field>
        <Field label="Time">
          <Input name="time" type="time" defaultValue={defaultTime} required />
        </Field>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-medium">Who is responsible</legend>
        <div className="flex flex-col gap-2">
          {parents.map((p) => (
            <Chip key={p.id} type="radio" name="responsible" value={p.id} defaultChecked={p.id === myId}>
              {p.label}
            </Chip>
          ))}
          <Chip type="radio" name="responsible" value="none">
            Unassigned
          </Chip>
        </div>
      </fieldset>

      <Field label="Note (optional)">
        <Textarea name="note" maxLength={500} />
      </Field>

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save item"}
      </Button>
    </form>
  );
}
