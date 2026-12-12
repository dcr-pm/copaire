import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { categoryLabel } from "@/lib/categories";
import { getHousehold } from "@/lib/data/household";
import { getOccurrence } from "@/lib/data/items";
import { formatLongDate, formatTime } from "@/lib/time";
import { AppNav } from "@/components/app-nav";
import { safeReturnPath } from "@/components/items/options";
import { RepeatIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { ItemActions } from "./item-actions";

export const metadata: Metadata = { title: "Item · Copaire" };

export default function ItemPage({ params, searchParams }: PageProps<"/items/[key]">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 pt-8 pb-28">
        <Suspense fallback={<Skeleton rows={3} />}>
          <ItemContent params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="calendar" />
    </>
  );
}

async function ItemContent({ params, searchParams }: Pick<PageProps<"/items/[key]">, "params" | "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const [{ key }, sp] = await Promise.all([params, searchParams]);
  const occ = await getOccurrence(household, decodeURIComponent(key));
  if (!occ) notFound();

  const tz = household.family.timeZone;
  const back = safeReturnPath(sp.from, `/calendar?date=${occ.date}`);
  const what = occ.title ?? categoryLabel(occ.category);
  const who = (m: { isMe: boolean; displayName: string } | null, none: string) =>
    m ? (m.isMe ? "You" : m.displayName) : none;
  const here = `/items/${encodeURIComponent(occ.id)}?from=${encodeURIComponent(back)}`;

  return (
    <>
      <div className="flex items-center justify-between">
        <Link href={back} className="min-h-11 content-center font-bold text-accent">
          Back
        </Link>
        <Link
          href={`/items/${encodeURIComponent(occ.id)}/edit?from=${encodeURIComponent(here)}`}
          className="min-h-11 content-center px-2 font-bold text-accent"
        >
          Edit
        </Link>
      </div>

      {sp.saved === "1" ? <Notice>Changes saved.</Notice> : null}
      {sp.removed === "1" ? <Notice>Entry deleted. This item shows as not done again.</Notice> : null}

      <article className="flex flex-col gap-4 rounded-3xl bg-surface p-5">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-bold text-muted">{categoryLabel(occ.category)}</p>
          <h1 className="text-3xl leading-tight">{what}</h1>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted">When</dt>
          <dd className="font-semibold">
            {formatLongDate(occ.startsAt, tz)}, {formatTime(occ.startsAt, tz)}
          </dd>
          <dt className="text-muted">For</dt>
          <dd className="font-semibold">{occ.children.map((c) => c.name).join(", ") || "No child chosen"}</dd>
          <dt className="text-muted">Who</dt>
          <dd className="font-semibold">{who(occ.responsible, "Unassigned")}</dd>
          {occ.repeats ? (
            <>
              <dt className="text-muted">Repeats</dt>
              <dd className="flex items-center gap-1.5 font-semibold">
                <RepeatIcon /> {occ.repeats}
              </dd>
            </>
          ) : null}
          {occ.note ? (
            <>
              <dt className="text-muted">Note</dt>
              <dd className="whitespace-pre-line">{occ.note}</dd>
            </>
          ) : null}
        </dl>
        <p
          className={`rounded-2xl px-4 py-3 font-bold ${
            occ.completion ? "bg-accent-soft text-accent" : occ.status === "skipped" ? "bg-border/60 text-muted" : "bg-sun-soft"
          }`}
        >
          {occ.completion
            ? `Done by ${who(occ.completion.doneBy, "someone").replace(/^You$/, "you")} on ${formatLongDate(occ.completion.doneAt, tz)} at ${formatTime(occ.completion.doneAt, tz)}`
            : occ.status === "skipped"
              ? "Skipped"
              : "Planned"}
        </p>
      </article>

      <ItemActions
        occurrenceKey={occ.id}
        done={occ.completion !== null}
        skipped={occ.status === "skipped"}
        repeats={occ.repeats !== null}
        returnTo={back}
        entryHref={
          occ.completion?.mine ? `/log/${occ.completion.id}?from=${encodeURIComponent(here)}` : null
        }
      />
    </>
  );
}
