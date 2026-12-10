import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getOccurrence } from "@/lib/data/items";
import { localDate, localTime } from "@/lib/time";
import { weekdayOf } from "@/lib/recurrence";
import { ItemForm } from "@/components/items/item-form";
import { parentOptions, safeReturnPath } from "@/components/items/options";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Change item · Copaire" };

export default function EditItemPage({ params, searchParams }: PageProps<"/items/[key]/edit">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
      <Suspense fallback={<Skeleton rows={4} />}>
        <EditContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EditContent({ params, searchParams }: Pick<PageProps<"/items/[key]/edit">, "params" | "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const [{ key }, sp] = await Promise.all([params, searchParams]);
  const occ = await getOccurrence(household, decodeURIComponent(key));
  if (!occ) notFound();

  const tz = household.family.timeZone;
  const date = localDate(occ.startsAt, tz);
  const back = safeReturnPath(sp.from, `/calendar?date=${occ.date}`);
  // After "this and future" the stored key can change, so go back to the calendar for that day.
  const afterSave = occ.rule ? `/calendar?date=${occ.date}` : back;

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Change item</h1>
        <Link href={back} className="min-h-11 content-center px-2 font-bold text-accent">
          Cancel
        </Link>
      </div>
      <ItemForm
        mode="edit"
        occurrenceKey={occ.id}
        isSeries={occ.rule !== null}
        values={{
          category: occ.category,
          title: occ.title ?? "",
          childIds: occ.children.map((c) => c.id),
          date,
          time: localTime(occ.startsAt, tz),
          responsible: occ.responsible?.id ?? "none",
          note: occ.note ?? "",
          repeats: occ.rule !== null,
          repeatDays: occ.rule?.days ?? [weekdayOf(date)],
          until: occ.rule?.until ?? "",
        }}
        kids={household.children}
        parents={parentOptions(household)}
        returnTo={afterSave}
      />
    </>
  );
}
