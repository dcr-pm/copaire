import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getEntry } from "@/lib/data/log";
import { formatLongDate, formatTime } from "@/lib/time";
import { safeReturnPath } from "@/components/items/options";
import { Skeleton } from "@/components/ui/skeleton";
import { EntryForm } from "./entry-form";

export const metadata: Metadata = { title: "Change entry · Copaire" };

export default function EntryPage({ params, searchParams }: PageProps<"/log/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
      <Suspense fallback={<Skeleton rows={3} />}>
        <EntryContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EntryContent({ params, searchParams }: Pick<PageProps<"/log/[id]">, "params" | "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const entry = await getEntry(household, id);
  if (!entry) notFound();
  const from = safeReturnPath(sp.from, "/log");
  const tz = household.family.timeZone;

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Change entry</h1>
        <Link href={from} className="min-h-11 content-center px-2 font-bold text-accent">
          Cancel
        </Link>
      </div>
      <p className="text-muted">
        {entry.title ? `${entry.title}, done` : "Done"}
        {entry.doneBy ? ` by ${entry.doneBy.isMe ? "you" : entry.doneBy.displayName}` : ""} on{" "}
        {formatLongDate(entry.doneAt, tz)} at {formatTime(entry.doneAt, tz)}. Who did it and when stay as they were
        recorded. The entry will show as edited.
      </p>
      <EntryForm entry={entry} kids={household.children} returnTo={from} />
    </>
  );
}
