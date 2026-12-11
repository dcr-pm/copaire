import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getMoneyView } from "@/lib/data/money-view";
import { localDate, startOfMonth } from "@/lib/time";
import { Skeleton } from "@/components/ui/skeleton";
import { currencySymbol } from "../form-helpers";
import { SettleForm } from "./settle-form";

export const metadata: Metadata = { title: "Record a settle-up · Copaire" };

export default function SettlePage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Record a settle-up</h1>
        <Link href="/money" className="min-h-11 content-center px-2 font-bold text-accent">
          Cancel
        </Link>
      </div>
      <Suspense fallback={<Skeleton rows={3} />}>
        <Settle />
      </Suspense>
    </main>
  );
}

async function Settle() {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const today = localDate(new Date(), household.family.timeZone);
  const v = await getMoneyView(household, startOfMonth(today));
  if (!v.other) redirect("/money");
  return (
    <>
      <p className="text-muted">
        {v.balanceLine}. Record a payment made outside Copaire, and the balance updates. Copaire never moves money.
      </p>
      <SettleForm
        otherName={v.other.displayName}
        amount={v.owedToMe === 0 ? "" : (Math.abs(v.owedToMe) / 100).toFixed(2)}
        direction={v.owedToMe < 0 ? "from-me" : "to-me"}
        today={today}
        currencySymbol={currencySymbol(household.family.currency)}
      />
    </>
  );
}
