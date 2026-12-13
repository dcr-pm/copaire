import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { isPlanKind, PLAN_KINDS } from "@/lib/planners";
import { localDate } from "@/lib/time";
import { AppNav } from "@/components/app-nav";
import { PlanGlyph } from "@/components/plan-glyph";
import { ChevronIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { PlanForm } from "./plan-form";

export const metadata: Metadata = { title: "New plan · Copaire" };

export default function NewPlanPage({ searchParams }: PageProps<"/plans/new">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <Link href="/plans" className="-ml-1 flex min-h-11 w-fit items-center gap-1 text-sm font-bold text-accent">
          <ChevronIcon dir="left" className="h-4 w-4" /> Plans
        </Link>
        <Suspense fallback={<Skeleton rows={4} />}>
          <NewPlanContent searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="calendar" />
    </>
  );
}

async function NewPlanContent({ searchParams }: Pick<PageProps<"/plans/new">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const params = await searchParams;
  const kind = isPlanKind(params.kind) ? params.kind : "holiday";
  const meta = PLAN_KINDS.find((k) => k.key === kind)!;
  return (
    <>
      <header className="flex items-center gap-3">
        <PlanGlyph kind={kind} size={52} />
        <div>
          <h1 className="text-2xl leading-tight">{meta.label}</h1>
          <p className="text-sm text-muted">{meta.blurb}</p>
        </div>
      </header>
      <PlanForm
        kind={kind}
        today={localDate(new Date(), household.family.timeZone)}
        parents={household.members.map((m) => ({ id: m.id, name: m.isMe ? `${m.displayName} (you)` : m.displayName, me: m.isMe }))}
        kids={household.children}
      />
    </>
  );
}
