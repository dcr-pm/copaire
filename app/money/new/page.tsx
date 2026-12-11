import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { localDate } from "@/lib/time";
import { Skeleton } from "@/components/ui/skeleton";
import { ExpenseForm } from "../expense-form";
import { currencySymbol, payersFor } from "../form-helpers";

export const metadata: Metadata = { title: "Add expense · Copaire" };

export default function NewExpensePage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Add expense</h1>
        <Link href="/money" className="min-h-11 content-center px-2 font-bold text-accent">
          Cancel
        </Link>
      </div>
      <Suspense fallback={<Skeleton rows={4} />}>
        <NewExpense />
      </Suspense>
    </main>
  );
}

async function NewExpense() {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  return (
    <ExpenseForm
      values={{
        id: null,
        amount: "",
        category: "",
        childIds: household.children.length === 1 ? [household.children[0].id] : [],
        paidBy: household.me.id,
        spentOn: localDate(new Date(), household.family.timeZone),
        description: "",
      }}
      kids={household.children}
      payers={payersFor(household)}
      currencySymbol={currencySymbol(household.family.currency)}
    />
  );
}
