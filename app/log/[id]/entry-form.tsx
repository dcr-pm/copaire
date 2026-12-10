"use client";

import { useActionState, useState, useTransition } from "react";
import { removeEntry, saveEntry, type EntryFormState } from "@/app/actions/log";
import { CATEGORIES } from "@/lib/categories";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function EntryForm({
  entry,
  kids,
  returnTo,
}: {
  entry: { id: string; category: string; childIds: string[]; note: string | null };
  kids: { id: string; name: string }[];
  returnTo: string;
}) {
  const [state, action, pending] = useActionState<EntryFormState, FormData>(saveEntry, { error: null });
  const [removing, startRemove] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="flex flex-col gap-6">
        <input type="hidden" name="id" value={entry.id} />
        <input type="hidden" name="returnTo" value={returnTo} />
        {state.error ? <Notice tone="error">{state.error}</Notice> : null}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 font-bold">What</legend>
          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((c) => (
              <Chip key={c.key} type="radio" name="category" value={c.key} defaultChecked={c.key === entry.category} required>
                {c.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 font-bold">For</legend>
          <div className="flex flex-wrap gap-2">
            {kids.map((k) => (
              <Chip key={k.id} type="checkbox" name="child" value={k.id} defaultChecked={entry.childIds.includes(k.id)}>
                {k.name}
              </Chip>
            ))}
          </div>
        </fieldset>

        <Field label="Note (optional)">
          <Textarea name="note" maxLength={500} defaultValue={entry.note ?? ""} />
        </Field>

        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </form>

      {removeError ? <Notice tone="error">{removeError}</Notice> : null}
      {confirm ? (
        <div className="flex flex-col gap-2 rounded-3xl border-2 border-border bg-surface p-4">
          <p className="font-bold">Remove this entry from the log?</p>
          <p className="text-sm text-muted">If it was a planned item, it will show as not done again.</p>
          <Button
            variant="secondary"
            disabled={removing}
            onClick={() =>
              startRemove(async () => {
                const r = await removeEntry(entry.id, returnTo);
                if (!r.ok) setRemoveError(r.error);
              })
            }
          >
            {removing ? "Removing…" : "Remove entry"}
          </Button>
          <Button variant="quiet" onClick={() => setConfirm(false)}>
            Keep it
          </Button>
        </div>
      ) : (
        <Button variant="quiet" className="self-center text-danger" onClick={() => setConfirm(true)}>
          Remove entry
        </Button>
      )}
    </div>
  );
}
