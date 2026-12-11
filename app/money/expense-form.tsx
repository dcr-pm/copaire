"use client";

import { useActionState, useState, useTransition } from "react";
import { removeExpenseAction, saveExpenseAction, type MoneyFormState } from "@/app/actions/money";
import { EXPENSE_CATEGORIES, QUICK_AMOUNTS } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export type ExpenseFormValues = {
  id: string | null;
  amount: string;
  category: string;
  childIds: string[];
  paidBy: string;
  spentOn: string;
  description: string;
};

/** Add or change an expense (EXP-1). No receipt photos. */
export function ExpenseForm({
  values,
  kids,
  payers,
  currencySymbol,
}: {
  values: ExpenseFormValues;
  kids: { id: string; name: string }[];
  payers: { id: string; label: string }[];
  currencySymbol: string;
}) {
  const [state, action, pending] = useActionState<MoneyFormState, FormData>(saveExpenseAction, { error: null });
  const [amount, setAmount] = useState(values.amount);
  const [removing, startRemove] = useTransition();
  const [removeError, setRemoveError] = useState<string | null>(null);

  return (
    <form action={action} className="flex flex-col gap-5" aria-busy={pending}>
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      {removeError ? <Notice tone="error">{removeError}</Notice> : null}
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}

      <div className="flex flex-col gap-2">
        <label htmlFor="amount" className="font-bold">
          Amount
        </label>
        <div className="flex items-center gap-2">
          <span className="font-display text-2xl font-semibold text-muted" aria-hidden="true">
            {currencySymbol}
          </span>
          <Input
            id="amount"
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Quick amounts">
          {QUICK_AMOUNTS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAmount(String(a))}
              className="min-h-11 rounded-2xl border-2 border-border bg-surface px-4 font-bold"
            >
              {currencySymbol}
              {a}
            </button>
          ))}
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-bold">What was it for</legend>
        <div className="grid grid-cols-2 gap-2">
          {EXPENSE_CATEGORIES.map((c) => (
            <Chip key={c.key} type="radio" name="category" value={c.key} defaultChecked={values.category === c.key} required>
              {c.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-bold">For</legend>
        <div className="flex flex-wrap gap-2">
          {kids.map((k) => (
            <Chip key={k.id} type="checkbox" name="child" value={k.id} defaultChecked={values.childIds.includes(k.id)}>
              {k.name}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-bold">Who paid</legend>
        <div className="flex flex-wrap gap-2">
          {payers.map((p) => (
            <Chip key={p.id} type="radio" name="paidBy" value={p.id} defaultChecked={values.paidBy === p.id} required>
              {p.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <Field label="Date">
        <Input name="spentOn" type="date" defaultValue={values.spentOn} required />
      </Field>

      <Field label="Description (optional)">
        <Input name="description" maxLength={80} defaultValue={values.description} placeholder="Hockey sign-up" autoComplete="off" />
      </Field>

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : values.id ? "Save changes" : "Add expense"}
      </Button>

      {values.id ? (
        <Button
          type="button"
          variant="quiet"
          disabled={removing}
          onClick={() =>
            startRemove(async () => {
              const r = await removeExpenseAction(values.id!);
              if (r && !r.ok) setRemoveError(r.error);
            })
          }
        >
          {removing ? "Removing…" : "Remove expense"}
        </Button>
      ) : null}
    </form>
  );
}
