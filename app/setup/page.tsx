import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { getCircle } from "@/lib/data/circle";
import { pendingJoin, pendingPlanJoin } from "@/lib/join-cookie";
import { Skeleton } from "@/components/ui/skeleton";
import { Pip } from "@/components/pip";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Set up · Copaire" };

export default function SetupPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-10">
      <div className="flex flex-col gap-2">
        <Pip mood="hello" size={64} />
        <h1 className="text-3xl">Set up your family</h1>
        <p className="text-muted">
          Copaire will hold your family&apos;s daily plan, a record of the care you give, and a garden you grow
          together. Setup takes about a minute, and you can change it later.
        </p>
      </div>
      <Suspense fallback={<Skeleton rows={3} />}>
        <SetupGate />
      </Suspense>
    </main>
  );
}

async function SetupGate() {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household !== "no-family") redirect("/today");
  // Invited to someone's family circle: go there, or finish joining, instead of starting a family.
  if ((await getCircle()) !== "none") redirect("/circle");
  const join = await pendingJoin();
  if (join) redirect(`/join/${join}`);
  const planJoin = await pendingPlanJoin();
  if (planJoin) redirect(`/plan/${planJoin}`);
  return <SetupForm />;
}
