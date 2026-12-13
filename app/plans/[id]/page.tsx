import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getPlan } from "@/lib/data/plans";
import { categoryLabel } from "@/lib/categories";
import { planKindLabel } from "@/lib/planners";
import { formatDayLabel, formatLocalDate, formatTime } from "@/lib/time";
import { AppNav } from "@/components/app-nav";
import { PlanGlyph } from "@/components/plan-glyph";
import { buttonClass } from "@/components/ui/button";
import { ChevronIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { PlanActions, ShareForm } from "./plan-forms";

export const metadata: Metadata = { title: "Plan · Copaire" };

export default function PlanPage({ params, searchParams }: PageProps<"/plans/[id]">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <Link href="/plans" className="-ml-1 flex min-h-11 w-fit items-center gap-1 text-sm font-bold text-accent">
          <ChevronIcon dir="left" className="h-4 w-4" /> Plans
        </Link>
        <Suspense fallback={<Skeleton rows={4} />}>
          <PlanContent params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="calendar" />
    </>
  );
}

async function PlanContent({ params, searchParams }: Pick<PageProps<"/plans/[id]">, "params" | "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const plan = await getPlan(household, id);
  if (!plan) notFound();
  const tz = household.family.timeZone;
  const now = new Date();
  const answered = plan.links.filter((l) => l.respondedAt);
  const placeholder = household.members.find((m) => m.isPlaceholder) ?? null;
  const hasOtherParent = household.members.some((m) => !m.isMe && !m.isPlaceholder);

  return (
    <>
      <header className="flex items-center gap-3">
        <PlanGlyph kind={plan.kind} size={52} />
        <div className="min-w-0">
          <p className="text-sm font-bold text-muted">{planKindLabel(plan.kind)}</p>
          <h1 className="text-2xl leading-tight">{plan.title}</h1>
          <p className="text-sm text-muted">
            {formatLocalDate(plan.startsOn, { weekday: "short", month: "short", day: "numeric" })} to{" "}
            {formatLocalDate(plan.endsOn, { weekday: "short", month: "short", day: "numeric" })}
          </p>
        </div>
      </header>

      {query.made === "1" ? <Notice>Plan made. Its items are on the calendar now.</Notice> : null}

      {answered.map((l) => (
        <section
          key={l.id}
          className={`rise-in flex flex-col gap-1 rounded-3xl p-4 ${l.response === "looks_good" ? "bg-accent-soft" : "bg-sun-soft"}`}
        >
          <p className="font-bold">{l.response === "looks_good" ? "The other parent said it looks good" : "The other parent asked for a change"}</p>
          {l.responseNote ? <p className="text-on-sun">&ldquo;{l.responseNote}&rdquo;</p> : null}
          <p className="text-xs text-muted">
            {l.respondedAt ? `${formatDayLabel(l.respondedAt, now, tz)}, ${formatTime(l.respondedAt, tz)}` : null}
          </p>
        </section>
      ))}

      <section aria-labelledby="items-heading" className="flex flex-col gap-2">
        <h2 id="items-heading" className="text-lg">
          {plan.items} {plan.items === 1 ? "item" : "items"}
        </h2>
        <ol className="flex flex-col gap-2">
          {plan.list.map((i) => (
            <li key={i.id} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3">
              <span className="w-16 shrink-0 text-sm leading-tight font-bold text-accent">
                {formatDayLabel(i.startsAt, now, tz)}
                <br />
                <span className="font-normal text-muted">{formatTime(i.startsAt, tz)}</span>
              </span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="font-bold">{i.title ?? categoryLabel(i.category)}</span>
                {i.who ? <span className="block text-sm text-muted">{i.who}</span> : null}
              </span>
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted">Change any item from the calendar, like any other.</p>
      </section>

      <ShareForm
        planId={plan.id}
        canInvite={!hasOtherParent}
        inviteName={placeholder?.displayName ?? null}
        links={plan.links.map((l) => ({
          id: l.id,
          open: l.open,
          joined: l.joined,
          allowJoin: l.allowJoin,
          label: `Made ${formatDayLabel(l.createdAt, now, tz)} · ${
            l.open ? `works until ${formatLocalDate(l.expiresAt.toISOString().slice(0, 10), { month: "short", day: "numeric" })}` : "switched off or expired"
          }`,
        }))}
      />

      <section className="flex flex-col gap-2 rounded-3xl bg-surface p-4">
        <h2 className="text-lg">Add to your calendar</h2>
        <p className="text-sm text-muted">
          Download the plan as a calendar file. It opens in Google Calendar, Apple Calendar and most others.
        </p>
        <a href={`/plans/${plan.id}/calendar`} className={buttonClass("secondary", "self-start")} download>
          Download calendar file
        </a>
      </section>

      <PlanActions planId={plan.id} />
    </>
  );
}
