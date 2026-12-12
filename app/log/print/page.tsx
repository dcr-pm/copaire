import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { describeFilters, filtersFor, getLog } from "@/lib/data/log-request";
import { byDay, toLogRows } from "@/lib/data/log-view";
import { describeRange, filtersToQuery } from "@/lib/log";
import { formatLongDate } from "@/lib/time";
import { Skeleton } from "@/components/ui/skeleton";
import { PrintButton } from "@/components/print-button";

export const metadata: Metadata = { title: "Effort log · Copaire" };

export default function LogPrintPage({ searchParams }: PageProps<"/log/print">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 bg-surface px-5 py-8 print:max-w-none print:p-0">
      <Suspense fallback={<Skeleton rows={5} />}>
        <PrintContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function PrintContent({ searchParams }: Pick<PageProps<"/log/print">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const f = filtersFor(household, await searchParams);
  const { entries, more } = await getLog(household, f);
  const tz = household.family.timeZone;
  const groups = byDay(toLogRows(entries, tz, { youLabel: false }));

  return (
    <>
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/log?${filtersToQuery(f)}`} className="min-h-11 content-center font-bold text-accent">
          Back
        </Link>
        <PrintButton />
      </div>
      <p className="text-sm text-muted print:hidden">
        Choose “Save as PDF” in the print window to keep a copy.
      </p>

      <header className="flex flex-col gap-1 border-b border-border pb-3">
        <h1 className="text-2xl">Effort log</h1>
        <p className="font-bold">{describeRange(f.from, f.to)}</p>
        <p className="text-sm text-muted">
          {describeFilters(household, f)} · {entries.length} {entries.length === 1 ? "entry" : "entries"}
        </p>
      </header>

      {groups.length === 0 ? (
        <p className="text-muted">Nothing was marked done for these dates and filters.</p>
      ) : (
        <div className="flex flex-col gap-4 text-sm">
          {groups.map((g) => (
            <section key={g.day} className="break-inside-avoid">
              <h2 className="mb-1 text-base">{g.label}</h2>
              <table className="w-full border-collapse">
                <thead className="sr-only">
                  <tr>
                    <th>Done at</th>
                    <th>What</th>
                    <th>Done by</th>
                  </tr>
                </thead>
                <tbody>
                  {g.rows.map((r) => (
                    <tr key={r.id} className="border-t border-border align-top">
                      <td className="w-20 py-1.5 pr-2 whitespace-nowrap">{r.doneTime}</td>
                      <td className="py-1.5 pr-2">
                        <span className="font-bold">{r.what}</span>
                        {r.children ? ` · ${r.children}` : ""}
                        {r.scheduled ? <span className="text-muted"> · planned for {r.scheduled}</span> : null}
                        {r.editedLabel ? <span className="text-muted"> · {r.editedLabel}</span> : null}
                        {r.note ? <div className="text-muted whitespace-pre-line">{r.note}</div> : null}
                      </td>
                      <td className="py-1.5 text-right whitespace-nowrap">{r.by}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}
      {more ? <p className="text-sm text-muted">Only the latest entries fit. Choose fewer dates to see the rest.</p> : null}
      <footer className="border-t border-border pt-3 text-xs text-muted">
        Made with Copaire on {formatLongDate(new Date(), tz)}. Times are when each item was marked done.
      </footer>
    </>
  );
}
