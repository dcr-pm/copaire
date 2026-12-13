import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getRewards } from "@/lib/data/rewards";
import { AppNav } from "@/components/app-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { RewardFlash } from "@/components/rewards";
import { RewardsScreen } from "./rewards-screen";

export const metadata: Metadata = { title: "Your rewards · Copaire" };

const DONE: Record<string, string> = {
  added: "Reward added.",
  saved: "Reward saved.",
  removed: "Reward removed.",
  undone: "Claim undone. The flowers are back in your jar.",
};

export default function RewardsPage({ searchParams }: PageProps<"/rewards">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 pt-8 pb-28">
        <Suspense fallback={<Skeleton rows={4} />}>
          <RewardsContent searchParams={searchParams} />
        </Suspense>
      </main>
      <AppNav current="today" />
    </>
  );
}

async function RewardsContent({ searchParams }: Pick<PageProps<"/rewards">, "searchParams">) {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const [view, params] = await Promise.all([getRewards(household), searchParams]);
  const done = typeof params.done === "string" ? (DONE[params.done] ?? null) : null;
  const claimed = typeof params.claim === "string" ? (view.claims.find((c) => c.id === params.claim)?.title ?? null) : null;
  return (
    <>
      {done || claimed ? <RewardFlash key={`${params.done}${params.claim}`} message={done} claimed={claimed} /> : null}
      <RewardsScreen view={view} timeZone={household.family.timeZone} />
    </>
  );
}
