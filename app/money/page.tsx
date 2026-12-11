import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getMoneyView } from "@/lib/data/money-view";
import { addMonths, formatLocalDate, isLocalDate, localDate, startOfMonth } from "@/lib/time";
import { AppNav } from "@/components/app-nav";
import { buttonClass } from "@/components/ui/button";
import { ChevronIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { RemoveSettlement } from "./remove-settlement";

export const metadata: Metadata = { title: "Money · Copaire" };

export default function MoneyPage({ searchParams }: PageProps<"/money">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl">Money</h1>
          <Link href="/money/new" className={buttonClass("primary", "min-h-11 px-4 text-sm")}>
            Add expense
          </Link>
        </div>
        <Suspense fallback={<Skeleton rows={4} />}>
          <MoneyContent searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="money" />
    </>
  );
}

const FLASH: Record<string, string> = {
  added: "Expense added.",
  saved: "Expense saved.",
  removed: "Expense removed.",
  settled: "Settle-up recorded.",
};

async function MoneyContent({ searchParams }: Pick<PageProps<"/money">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const sp = await searchParams;
  const thisMonth = startOfMonth(localDate(new Date(), household.family.timeZone));
  const asked = typeof sp.month === "string" && isLocalDate(`${sp.month}-01`) ? `${sp.month}-01` : thisMonth;
  const v = await getMoneyView(household, asked);
  const flash = Object.keys(FLASH).find((k) => sp[k] === "1");
  const monthParam = (m: string) => `/money?month=${m.slice(0, 7)}`;

  return (
    <>
      {flash ? <Notice>{FLASH[flash]}</Notice> : null}

      {v.other ? (
        <section className="flex flex-col gap-2.5 rounded-3xl bg-sun p-5 text-[#1e2233]" aria-labelledby="balance-heading">
          <p className="text-xs font-extrabold tracking-wide uppercase opacity-75">Balance · split {v.splitLabel}</p>
          <h2 id="balance-heading" className="font-display text-3xl font-semibold leading-tight">
            {v.balanceLine}
          </h2>
          <p className="text-sm font-bold opacity-75">{v.paidLine} this month</p>
          <Link href="/money/settle" className="mt-1 inline-flex min-h-11 items-center justify-center rounded-2xl bg-[#1e2233] px-4 font-extrabold text-white">
            Record a settle-up
          </Link>
        </section>
      ) : (
        <div className="flex flex-col gap-2 rounded-3xl bg-surface p-5">
          <p className="font-bold">Keep track of what you spend on the kids.</p>
          <p className="text-sm text-muted">
            Add the other parent in <Link href="/family" className="font-bold text-accent">Family</Link> to see who owes whom.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <Link href={monthParam(addMonths(v.month, -1))} aria-label="Month before" className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-accent">
          <ChevronIcon dir="left" />
        </Link>
        <div className="text-center">
          <h2 className="text-xl">{formatLocalDate(v.month, { month: "long", year: "numeric" })}</h2>
          <p className="text-sm font-bold text-muted">{v.totalLine}</p>
        </div>
        {v.month < v.thisMonth ? (
          <Link href={monthParam(addMonths(v.month, 1))} aria-label="Month after" className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-accent">
            <ChevronIcon />
          </Link>
        ) : (
          <span className="h-11 w-11" aria-hidden="true" />
        )}
      </div>

      {v.rows.length === 0 ? (
        <div className="flex flex-col items-start gap-2 rounded-3xl border-2 border-dashed border-border p-5">
          <p className="font-bold">No expenses this month.</p>
          <p className="text-muted">Add a sign-up fee, new shoes or a school trip, and it will show here.</p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-3xl bg-surface">
          {v.rows.map((r) => (
            <li key={r.id}>
              <Link href={`/money/${r.id}`} className="flex items-center gap-3 px-4 py-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ${r.mine ? "bg-accent" : "bg-[#b4540a]"}`}
                  aria-hidden="true"
                >
                  {r.initials}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-extrabold">
                    {r.what}
                    {r.upcoming ? <span className="ml-1.5 rounded-full bg-sun-soft px-2 py-0.5 text-xs font-bold">Upcoming</span> : null}
                  </span>
                  <span className="text-sm text-muted">
                    {[r.date, r.children, r.category, `paid by ${r.paidBy}`].filter(Boolean).join(" · ")}
                    {r.edited ? " · edited" : ""}
                  </span>
                </span>
                <span className="shrink-0 font-display text-lg font-semibold">{r.amount}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {v.settlements.length > 0 ? (
        <section className="flex flex-col gap-2" aria-labelledby="settle-heading">
          <h2 id="settle-heading" className="text-base">
            Settle-ups
          </h2>
          <ul className="flex flex-col divide-y divide-border rounded-3xl bg-surface">
            {v.settlements.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="flex flex-col">
                  <span className="font-bold">{s.line}</span>
                  <span className="text-sm text-muted">{s.date}</span>
                </span>
                {s.canRemove ? <RemoveSettlement id={s.id} /> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <a href={`/money/export?month=${v.month.slice(0, 7)}`} className={buttonClass("secondary")} download>
        Download CSV
      </a>
      <p className="text-sm text-muted">Copaire records who paid. It never moves money.</p>
    </>
  );
}
