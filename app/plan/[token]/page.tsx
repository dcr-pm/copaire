import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { startPlanJoinAction } from "@/app/actions/plans";
import { getSession } from "@/lib/data/session";
import { getHousehold } from "@/lib/data/household";
import { viewSharedPlan } from "@/lib/data/plans";
import { categoryLabel } from "@/lib/categories";
import { planKindLabel } from "@/lib/planners";
import { formatDayLabel, formatLocalDate, formatTime } from "@/lib/time";
import { Pip } from "@/components/pip";
import { PlanGlyph } from "@/components/plan-glyph";
import { Button, buttonClass } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PlanJoinForm, RespondForm } from "./shared-forms";

export const metadata: Metadata = { title: "A plan for the children · Copaire", robots: { index: false } };

/** What the other parent sees: one plan, no account needed. */
export default function SharedPlanPage({ params }: PageProps<"/plan/[token]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-10">
      <Suspense fallback={<Skeleton rows={4} />}>
        <SharedPlan params={params} />
      </Suspense>
    </main>
  );
}

async function SharedPlan({ params }: Pick<PageProps<"/plan/[token]">, "params">) {
  const { token } = await params;
  const plan = await viewSharedPlan(token);
  if (!plan) {
    return (
      <>
        <Pip mood="idle" size={72} />
        <h1 className="text-3xl">This link no longer works</h1>
        <p className="text-muted">
          It may have expired after 30 days, or the parent who sent it switched it off. Ask them to send a new one.
        </p>
        <Link href="/about" className="font-bold text-accent">
          What is Copaire?
        </Link>
      </>
    );
  }
  const tz = plan.timeZone;
  const now = new Date();
  const kids = [...new Set(plan.items.flatMap((i) => i.children))];

  return (
    <>
      <header className="flex flex-col gap-3">
        <Pip mood="hello" size={64} />
        <p className="font-bold text-accent">{plan.sender} sent you a plan</p>
        <div className="flex items-center gap-3">
          <PlanGlyph kind={plan.kind} size={52} />
          <div className="min-w-0">
            <h1 className="text-3xl leading-tight">{plan.title}</h1>
            <p className="text-sm text-muted">
              {planKindLabel(plan.kind)}
              {kids.length ? ` for ${kids.join(", ")}` : ""} ·{" "}
              {formatLocalDate(plan.startsOn, { month: "short", day: "numeric" })} to{" "}
              {formatLocalDate(plan.endsOn, { month: "short", day: "numeric", year: "numeric" })}
            </p>
          </div>
        </div>
      </header>

      <ol className="flex flex-col gap-2">
        {plan.items.map((i, n) => (
          <li key={n} className="rise-in flex items-center gap-3 rounded-2xl bg-surface px-4 py-3" style={{ "--i": n } as React.CSSProperties}>
            <span className="w-20 shrink-0 text-sm leading-tight font-bold text-accent">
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

      <RespondForm token={token} sender={plan.sender} response={plan.response} note={plan.responseNote} />

      <a href={`/plan/${token}/calendar`} className={buttonClass("secondary")} download>
        Add to my calendar
      </a>

      {plan.allowJoin ? <JoinSection token={token} sender={plan.sender} forName={plan.forName} /> : null}

      <p className="text-sm text-muted">
        This link opens this plan only and works until{" "}
        {formatLocalDate(plan.expiresAt.toISOString().slice(0, 10), { month: "long", day: "numeric" })}. You don&apos;t need an
        account to answer.{" "}
        <Link href="/about" className="font-bold text-accent">
          What is Copaire?
        </Link>
      </p>
    </>
  );
}

async function JoinSection({ token, sender, forName }: { token: string; sender: string; forName: string | null }) {
  const session = await getSession();
  const intro = (
    <div className="flex flex-col gap-1">
      <h2 className="text-xl">Plan together in Copaire</h2>
      <p className="text-sm">
        {sender} invited you to share the family&apos;s plan: see what the children need each day, mark things done with one
        tap, and find who did what in seconds.
      </p>
    </div>
  );
  if (!session) {
    return (
      <section className="flex flex-col gap-3 rounded-3xl bg-goal-soft p-4">
        {intro}
        <form action={startPlanJoinAction}>
          <input type="hidden" name="token" value={token} />
          <Button type="submit" className="w-full">
            Sign in to join
          </Button>
        </form>
        <p className="text-xs text-muted">Sign in with your email. No password needed.</p>
      </section>
    );
  }
  const household = await getHousehold();
  if (household !== "no-family" && household !== "signed-out") {
    return (
      <section className="flex flex-col gap-2 rounded-3xl bg-surface p-4">
        <p className="font-bold">You already have a family in Copaire</p>
        <p className="text-sm text-muted">For now an account can belong to one family.</p>
        <Link href="/today" className={buttonClass("secondary", "self-start")}>
          Go to Today
        </Link>
      </section>
    );
  }
  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-goal-soft p-4">
      {intro}
      <PlanJoinForm token={token} name={forName ?? ""} />
    </section>
  );
}
