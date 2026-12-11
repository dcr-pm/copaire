import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CATEGORIES } from "@/lib/categories";
import { getHousehold } from "@/lib/data/household";
import { getLog, LOG_LIMIT } from "@/lib/data/log";
import { byDay, toLogRows } from "@/lib/data/log-view";
import { describeRange, filtersToQuery, parseLogFilters, RANGES } from "@/lib/log";
import { localDate } from "@/lib/time";
import { AppNav } from "@/components/app-nav";
import { buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterForm } from "./filter-form";

export const metadata: Metadata = { title: "Effort log · Copaire" };

export default function LogPage({ searchParams }: PageProps<"/log">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <h1 className="text-3xl">Effort log</h1>
        <Suspense fallback={<Skeleton rows={5} />}>
          <LogContent searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="log" />
    </>
  );
}

async function LogContent({ searchParams }: Pick<PageProps<"/log">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const params = await searchParams;
  const tz = household.family.timeZone;
  const f = parseLogFilters(params, {
    today: localDate(new Date(), tz),
    memberIds: household.members.map((m) => m.id),
    childIds: household.children.map((c) => c.id),
    defaultPerson: household.me.id,
  });
  const { entries, more } = await getLog(household, f);
  const rows = toLogRows(entries, tz, { youLabel: true });
  const query = filtersToQuery(f);
  const here = `/log?${query}`;
  const withRange = (range: string) => {
    const p = new URLSearchParams(query);
    p.set("range", range);
    if (range !== "custom") {
      p.delete("from");
      p.delete("to");
    } else {
      p.set("from", f.from);
      p.set("to", f.to);
    }
    return `/log?${p.toString()}`;
  };

  return (
    <>
      <nav aria-label="Dates" className="-mx-5 overflow-x-auto px-5">
        <ul className="flex gap-2">
          {RANGES.map((r) => (
            <li key={r.key}>
              <Link
                href={withRange(r.key)}
                aria-current={f.range === r.key ? "true" : undefined}
                className={`flex min-h-11 items-center whitespace-nowrap rounded-full border-2 px-4 text-sm font-bold ${
                  f.range === r.key ? "border-accent bg-accent-soft text-foreground" : "border-border bg-surface text-muted"
                }`}
              >
                {r.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <FilterForm
        filters={{ ...f, person: f.person ?? "all" }}
        people={household.members.map((m) => ({ id: m.id, label: m.isMe ? `Me (${m.displayName})` : m.displayName }))}
        kids={household.children}
        categories={CATEGORIES.map((c) => ({ id: c.key, label: c.label }))}
      />

      {params.saved === "1" ? <Notice>Entry saved.</Notice> : null}
      {params.removed === "1" ? <Notice>Entry removed.</Notice> : null}

      <div className="flex flex-col gap-1">
        <p className="font-bold">{describeRange(f.from, f.to)}</p>
        <div className="grid grid-cols-2 gap-2">
          <Link href={`/log/print?${query}`} className={buttonClass("secondary", "text-sm")}>
            Print or save PDF
          </Link>
          <a href={`/log/export?${query}`} className={buttonClass("secondary", "text-sm")} download>
            Download CSV
          </a>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-start gap-2 rounded-3xl border-2 border-dashed border-border p-5">
          <p className="font-bold">Nothing here yet.</p>
          <p className="text-muted">
            Things marked done show up here, with who did them and when. Try other dates or filters to see more.
          </p>
        </div>
      ) : (
        <ol className="flex flex-col gap-4">
          {byDay(rows).map((g) => (
            <li key={g.day} className="flex flex-col gap-2">
              <h2 className="text-base">{g.label}</h2>
              <ul className="flex flex-col divide-y divide-border rounded-3xl bg-surface">
                {g.rows.map((r) => (
                  <li key={r.id} className="flex items-start gap-3 px-4 py-3">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="font-bold">
                        {r.what}
                        {r.children ? <span className="font-normal text-muted"> · {r.children}</span> : null}
                      </span>
                      <span className="text-sm text-muted">
                        {r.by} at {r.doneTime}
                        {r.scheduled ? ` · planned for ${r.scheduled}` : ""}
                        {r.edited ? " · edited" : ""}
                      </span>
                      {r.note ? <span className="text-sm whitespace-pre-line">{r.note}</span> : null}
                    </div>
                    {r.mine && r.kind === "done" ? (
                      <Link
                        href={`/log/${r.id}?from=${encodeURIComponent(here)}`}
                        className="min-h-11 shrink-0 content-center px-1 text-sm font-bold text-accent"
                        aria-label={`Edit ${r.what}`}
                      >
                        Edit
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
      {more ? <Notice>Showing the latest {LOG_LIMIT} entries. Choose fewer dates to see the rest.</Notice> : null}
    </>
  );
}
