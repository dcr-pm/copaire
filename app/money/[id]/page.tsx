import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getExpense } from "@/lib/data/expenses";
import { getHousehold } from "@/lib/data/household";
import { expenseRow } from "@/lib/data/money-view";
import { localDate } from "@/lib/time";
import { Skeleton } from "@/components/ui/skeleton";
import { ExpenseForm } from "../expense-form";
import { currencySymbol, payersFor } from "../form-helpers";

export const metadata: Metadata = { title: "Expense · Copaire" };

export default function ExpensePage({ params }: PageProps<"/money/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
      <Suspense fallback={<Skeleton rows={4} />}>
        <ExpenseContent params={params} />
      </Suspense>
    </main>
  );
}

async function ExpenseContent({ params }: Pick<PageProps<"/money/[id]">, "params">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const { id } = await params;
  const e = await getExpense(household, id);
  if (!e) notFound();
  const today = localDate(new Date(), household.family.timeZone);
  const row = expenseRow(e, household, today);
  const mine = e.createdBy === household.me.id;

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">{mine ? "Change expense" : "Expense"}</h1>
        <Link href="/money" className="min-h-11 content-center px-2 font-bold text-accent">
          {mine ? "Cancel" : "Back"}
        </Link>
      </div>
      {mine ? (
        <ExpenseForm
          values={{
            id: e.id,
            amount: (e.amountCents / 100).toFixed(2),
            category: e.category,
            childIds: e.childIds,
            paidBy: e.paidBy,
            spentOn: e.spentOn,
            description: e.description ?? "",
          }}
          kids={household.children}
          payers={payersFor(household)}
          currencySymbol={currencySymbol(household.family.currency)}
        />
      ) : (
        <div className="flex flex-col gap-1 rounded-3xl bg-surface p-5">
          <p className="font-display text-2xl font-semibold">{row.amount}</p>
          <p className="font-bold">{row.what}</p>
          <p className="text-muted">
            {[row.date, row.children, row.category, `paid by ${row.paidBy}`].filter(Boolean).join(" · ")}
            {row.edited ? " · edited" : ""}
          </p>
          <p className="mt-2 text-sm text-muted">Only the person who logged an expense can change or remove it.</p>
        </div>
      )}
    </>
  );
}
