import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { listPlans } from "@/lib/data/plans";
import { PLAN_KINDS, planKindLabel } from "@/lib/planners";
import { formatLocalDate } from "@/lib/time";
import { AppNav } from "@/components/app-nav";
import { PlanGlyph } from "@/components/plan-glyph";
import { ChevronIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Plans · Copaire" };

export default function PlansPage({ searchParams }: PageProps<"/plans">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 pt-8 pb-28">
        <header className="flex flex-col gap-1">
          <Link href="/calendar" className="-ml-1 flex min-h-11 w-fit items-center gap-1 text-sm font-bold text-accent">
            <ChevronIcon dir="left" className="h-4 w-4" /> Calendar
          </Link>
          <h1 className="text-3xl">Plans</h1>
          <p className="text-muted">
            Ready-made planners for the busy moments. Each one fills the calendar, and you can send it to the other
            parent to look over, no account needed.
          </p>
        </header>
        <Suspense fallback={<Skeleton rows={4} />}>
          <PlansContent searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="calendar" />
    </>
  );
}

async function PlansContent({ searchParams }: Pick<PageProps<"/plans">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const [plans, params] = await Promise.all([listPlans(household), searchParams]);
  return (
    <>
      {params.deleted === "1" ? <Notice>Plan deleted, with its items.</Notice> : null}
      <section aria-labelledby="start-heading" className="flex flex-col gap-2">
        <h2 id="start-heading" className="text-lg">
          Start a plan
        </h2>
        <ul className="grid gap-2">
          {PLAN_KINDS.map((k, i) => (
            <li key={k.key} className="rise-in" style={{ "--i": i } as React.CSSProperties}>
              <Link href={`/plans/new?kind=${k.key}`} className="lift flex items-center gap-3 rounded-3xl bg-surface p-4">
                <PlanGlyph kind={k.key} />
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="font-bold">{k.label}</span>
                  <br />
                  <span className="text-sm text-muted">{k.blurb}</span>
                </span>
                <ChevronIcon className="h-5 w-5 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="mine-heading" className="flex flex-col gap-2">
        <h2 id="mine-heading" className="text-lg">
          Your plans
        </h2>
        {plans.length === 0 ? (
          <p className="rounded-3xl border-2 border-dashed border-border p-4 text-muted">
            No plans yet. Start one above; it takes about a minute.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {plans.map((p) => (
              <li key={p.id}>
                <Link href={`/plans/${p.id}`} className="lift flex items-center gap-3 rounded-3xl bg-surface p-4">
                  <PlanGlyph kind={p.kind} size={36} />
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="font-bold">{p.title}</span>
                    <br />
                    <span className="text-sm text-muted">
                      {planKindLabel(p.kind)} · {formatLocalDate(p.startsOn, { month: "short", day: "numeric" })} to{" "}
                      {formatLocalDate(p.endsOn, { month: "short", day: "numeric" })} · {p.items}{" "}
                      {p.items === 1 ? "item" : "items"}
                    </span>
                  </span>
                  {p.response ? (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        p.response === "looks_good" ? "bg-accent-soft text-accent" : "bg-sun-soft text-on-sun"
                      }`}
                    >
                      {p.response === "looks_good" ? "Looks good" : "Change asked"}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
