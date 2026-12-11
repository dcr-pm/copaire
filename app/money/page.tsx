import type { Metadata } from "next";
import { AppNav } from "@/components/app-nav";

export const metadata: Metadata = { title: "Money · Copaire" };

// Expense logging arrives in step 5 of milestone 2.5.
export default function MoneyPage() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <h1 className="text-3xl">Money</h1>
        <div className="flex flex-col gap-2 rounded-3xl border-2 border-dashed border-border p-5">
          <p className="font-bold">Shared expenses are on their way.</p>
          <p className="text-muted">You&apos;ll log what you spent for the kids here and see who owes whom. Copaire never moves money.</p>
        </div>
      </main>
      <AppNav current="money" />
    </>
  );
}
