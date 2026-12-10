import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { isLocalDate, localDate, localTime } from "@/lib/time";
import { weekdayOf } from "@/lib/recurrence";
import { ItemForm } from "@/components/items/item-form";
import { Skeleton } from "@/components/ui/skeleton";
import { parentOptions, safeReturnPath } from "@/components/items/options";

export const metadata: Metadata = { title: "Add item · Copaire" };

export default function NewItemPage({ searchParams }: PageProps<"/items/new">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
      <Suspense fallback={<Skeleton rows={4} />}>
        <NewItemContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function NewItemContent({ searchParams }: Pick<PageProps<"/items/new">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const params = await searchParams;

  const tz = household.family.timeZone;
  const now = new Date();
  const today = localDate(now, tz);
  const date = isLocalDate(params.date) && params.date >= today ? params.date : today;
  // Suggest the next whole hour.
  const hour = date === today ? Math.min(Number(localTime(now, tz).slice(0, 2)) + 1, 23) : 15;
  const returnTo = safeReturnPath(params.from, "/today");

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Add item</h1>
        <Link href={returnTo} className="min-h-11 content-center px-2 font-bold text-accent">
          Cancel
        </Link>
      </div>
      <ItemForm
        mode="add"
        values={{
          category: "pick_up",
          title: "",
          childIds: [],
          date,
          time: `${String(hour).padStart(2, "0")}:00`,
          responsible: household.me.id,
          note: "",
          repeats: false,
          repeatDays: [weekdayOf(date)],
          until: "",
        }}
        kids={household.children}
        parents={parentOptions(household)}
        returnTo={returnTo}
      />
    </>
  );
}
