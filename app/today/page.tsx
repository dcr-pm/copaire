import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getTodayView } from "@/lib/data/today";
import { getMyProgress } from "@/lib/data/game";
import { getTeamWeek } from "@/lib/data/team";
import { getMyBadges } from "@/lib/data/badges";
import { getUpcomingExpenses } from "@/lib/data/expenses";
import { expenseRow } from "@/lib/data/money-view";
import { addDays, formatTime, localDate } from "@/lib/time";
import { getMyCare } from "@/lib/data/care";
import { formatDuration } from "@/lib/care";
import { AppNav } from "@/components/app-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { toScreenData } from "./screen-data";
import { TodayScreen } from "./today-screen";

export const metadata: Metadata = { title: "Today · Copaire" };

export default function TodayPage({ searchParams }: PageProps<"/today">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 pt-8 pb-48">
        <Suspense fallback={<Skeleton rows={4} />}>
          <TodayContent searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="today" />
    </>
  );
}

async function TodayContent({ searchParams }: Pick<PageProps<"/today">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const today = localDate(new Date(), household.family.timeZone);
  const [view, progress, team, params, , expenses, care] = await Promise.all([
    getTodayView(household),
    getMyProgress(household),
    getTeamWeek(household),
    searchParams,
    // Stores the date of any badge reached since the last visit. Never blocks Today.
    getMyBadges(household).catch(() => null),
    getUpcomingExpenses(household, today, addDays(today, 60), 3),
    getMyCare(household),
  ]);
  const careData = {
    running: care.running
      ? {
          id: care.running.id,
          startedAt: care.running.startedAt.toISOString(),
          startedLabel: formatTime(care.running.startedAt, household.family.timeZone),
          children: care.running.childIds
            .map((id) => household.children.find((c) => c.id === id)?.name)
            .filter(Boolean)
            .join(", "),
        }
      : null,
    weekLabel: formatDuration(care.weekMinutes),
  };
  const upcomingExpenses = expenses.map((e) => {
    const r = expenseRow(e, household, today);
    return { id: r.id, what: r.what, children: r.children, amount: r.amount, paidBy: r.paidBy, day: r.date };
  });
  return (
    <TodayScreen
      data={toScreenData(view, progress, { done: team.done, goal: team.goal, progress: team.progress }, upcomingExpenses)}
      justAdded={params.added === "1"}
      care={careData}
    />
  );
}
