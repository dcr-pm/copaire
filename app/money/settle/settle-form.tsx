"use client";

import { useActionState } from "react";
import { recordSettlementAction, type MoneyFormState } from "@/app/actions/money";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function SettleForm({
  otherName,
  amount,
  direction,
  today,
  currencySymbol,
}: {
  otherName: string;
  amount: string;
  direction: "to-me" | "from-me";
  today: string;
  currencySymbol: string;
}) {
  const [state, action, pending] = useActionState<MoneyFormState, FormData>(recordSettlementAction, { error: null });
  return (
    <form action={action} className="flex flex-col gap-5" aria-busy={pending}>
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-bold">Who paid whom</legend>
        <Chip type="radio" name="direction" value="to-me" defaultChecked={direction === "to-me"}>
          {otherName} paid you
        </Chip>
        <Chip type="radio" name="direction" value="from-me" defaultChecked={direction === "from-me"}>
          You paid {otherName}
        </Chip>
      </fieldset>
      <Field label={`Amount (${currencySymbol})`}>
        <Input name="amount" inputMode="decimal" defaultValue={amount} placeholder="0.00" autoComplete="off" required />
      </Field>
      <Field label="Date">
        <Input name="settledOn" type="date" defaultValue={today} required />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Record settle-up"}
      </Button>
    </form>
  );
}
