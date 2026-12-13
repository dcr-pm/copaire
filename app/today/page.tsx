import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getGame } from "@/lib/data/game";
import { circleFromHousehold, getCirclePulse } from "@/lib/data/circle";
import { getTodayView } from "@/lib/data/today";
import { getJarBalance, getThanksPulse } from "@/lib/data/rewards";
import { getQuickAnswer } from "@/lib/data/quick-answer";
import { parseQuery } from "@/lib/quick-answer";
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
  const [view, game, circle, jar, thanks, params] = await Promise.all([
    getTodayView(household),
    getGame(household),
    getCirclePulse(circleFromHousehold(household)),
    getJarBalance(household),
    getThanksPulse(household),
    searchParams,
  ]);
  const query = parseQuery(params.q);
  const answers = query ? await getQuickAnswer(household, query) : null;
  const notice =
    params.joined === "1"
      ? "Welcome. You're part of the family's plan now."
      : params.added === "1"
      ? "Item added."
      : params.saved === "1"
        ? "Changes saved."
        : params.removed === "1"
          ? "Deleted."
          : null;
  return <TodayScreen data={toScreenData(view)} game={game} circle={circle} jar={jar} thanks={thanks} query={query} answers={answers} notice={notice} tour={params.tour === "1"} />;
}
