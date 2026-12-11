import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { getHousehold } from "@/lib/data/household";
import { AppNav } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FamilyForm } from "./family-form";
import { GameSettingsForm } from "./game-settings-form";
import { competitionState } from "@/lib/game-state";

export const metadata: Metadata = { title: "Family · Copaire" };

export default function FamilyPage() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <h1 className="text-3xl">Family</h1>
        <Suspense fallback={<Skeleton rows={3} />}>
          <FamilyContent />
        </Suspense>
      </main>
      <AppNav current="family" />
    </>
  );
}

async function FamilyContent() {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");
  const me = household.me;
  const others = household.members.filter((m) => !m.isMe);
  const competition = competitionState(household.members);
  const split = household.family.expenseSplit;

  return (
    <>
      <FamilyForm
        me={{ id: me.id, name: me.displayName }}
        others={others.map((m) => ({ id: m.id, name: m.displayName, placeholder: m.isPlaceholder }))}
        kids={household.children}
        canAddParent={household.members.length < 4}
        canAddChild={household.children.length < 12}
      />
      <p className="text-sm text-muted">
        Adding the other parent&apos;s name lets you assign items to them. It doesn&apos;t invite them or create an account.
      </p>
      <GameSettingsForm
        weeklyGoal={household.family.weeklyGoal}
        lateWindowMinutes={household.family.lateWindowMinutes}
        demeritsOn={household.family.demeritsOn}
        myCompetition={me.competitionOptIn}
        mySplit={
          split.memberId === me.id ? split.percent : split.memberId ? 100 - split.percent : 50
        }
        other={
          competition.other
            ? {
                name: competition.other.displayName,
                state: competition.other.isPlaceholder ? "no account yet" : competition.other.competitionOptIn ? "on" : "off",
              }
            : null
        }
      />
      <form action={signOut} className="flex items-center justify-between rounded-3xl bg-surface px-4 py-2 text-sm">
        <span className="text-muted">Signed in as {me.displayName}</span>
        <Button variant="quiet" type="submit">
          Sign out
        </Button>
      </form>
    </>
  );
}
