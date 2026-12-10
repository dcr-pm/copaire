import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getMyRecap, weekFrom } from "@/lib/data/recap-view";
import { formatWeekRange } from "@/lib/time";
import { PrintButton } from "@/components/print-button";
import { RecapCard } from "@/components/recap-card";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "My week · Copaire" };

export default function RecapPrintPage({ searchParams }: PageProps<"/recap/print">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 py-8 print:max-w-none">
      <Suspense fallback={<Skeleton rows={4} />}>
        <PrintContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function PrintContent({ searchParams }: Pick<PageProps<"/recap/print">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const { weekStart } = weekFrom((await searchParams).week, household.family.timeZone);
  const recap = await getMyRecap(household, weekStart);

  return (
    <>
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/recap?week=${weekStart}`} className="min-h-11 content-center font-bold text-accent">
          Back
        </Link>
        <PrintButton label="Print or save" />
      </div>
      <p className="text-sm text-muted print:hidden">
        Save it as a PDF from the print window, or take a screenshot of this page to send it.
      </p>
      <header>
        <p className="font-display font-semibold text-accent">Copaire · my week</p>
        <h1 className="text-2xl">{formatWeekRange(weekStart)}</h1>
      </header>
      <RecapCard recap={recap} name={household.me.displayName} />
    </>
  );
}
