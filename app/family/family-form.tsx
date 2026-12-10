"use client";

import { useActionState } from "react";
import { updateFamily, type FamilyFormState } from "@/app/actions/family";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

function NameRow({ id, name, label, op }: { id: string; name: string; label: string; op: string }) {
  return (
    <li className="flex items-end gap-2">
      <label className="flex flex-1 flex-col gap-1.5">
        <span className="text-sm font-bold">{label}</span>
        <Input name={`name-${id}`} defaultValue={name} maxLength={50} autoComplete="off" />
      </label>
      <Button type="submit" name="op" value={op} variant="secondary" className="px-4 text-sm">
        Save
      </Button>
    </li>
  );
}

export function FamilyForm({
  me,
  others,
  kids,
  canAddParent,
  canAddChild,
}: {
  me: { id: string; name: string };
  others: { id: string; name: string; placeholder: boolean }[];
  kids: { id: string; name: string }[];
  canAddParent: boolean;
  canAddChild: boolean;
}) {
  const [state, action, pending] = useActionState<FamilyFormState, FormData>(updateFamily, { error: null, saved: null });

  return (
    <form action={action} className="flex flex-col gap-5" aria-busy={pending}>
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      {state.saved ? <Notice>{state.saved}</Notice> : null}

      <section className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
        <h2 className="text-lg">Children</h2>
        <ul className="flex flex-col gap-3">
          {kids.map((k) => (
            <NameRow key={k.id} id={k.id} name={k.name} label="First name or nickname" op={`child:${k.id}`} />
          ))}
        </ul>
        {canAddChild ? (
          <div className="flex items-end gap-2 border-t border-border pt-3">
            <label className="flex flex-1 flex-col gap-1.5">
              <span className="text-sm font-bold">Add a child</span>
              <Input name="add-child" maxLength={40} autoComplete="off" placeholder="First name or nickname" />
            </label>
            <Button type="submit" name="op" value="add-child" className="px-4 text-sm">
              Add
            </Button>
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
        <h2 className="text-lg">Parents</h2>
        <ul className="flex flex-col gap-3">
          <NameRow id={me.id} name={me.name} label="Your name" op={`member:${me.id}`} />
          {others.map((m) =>
            m.placeholder ? (
              <NameRow key={m.id} id={m.id} name={m.name} label="Other parent" op={`member:${m.id}`} />
            ) : (
              <li key={m.id} className="flex flex-col">
                <span className="text-sm font-bold">Other parent</span>
                <span className="min-h-12 content-center">{m.name}</span>
              </li>
            ),
          )}
        </ul>
        {canAddParent && others.length === 0 ? (
          <div className="flex items-end gap-2 border-t border-border pt-3">
            <label className="flex flex-1 flex-col gap-1.5">
              <span className="text-sm font-bold">Add the other parent</span>
              <Input name="add-parent" maxLength={50} autoComplete="off" placeholder="Their name" />
            </label>
            <Button type="submit" name="op" value="add-parent" className="px-4 text-sm">
              Add
            </Button>
          </div>
        ) : null}
      </section>
    </form>
  );
}
