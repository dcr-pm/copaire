import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { getHousehold } from "@/lib/data/household";
import { AppNav } from "@/components/app-nav";
import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FamilyForm } from "./family-form";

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
        Adding the other parent&apos;s name lets you assign items to them. To bring them in, send them a plan from{" "}
        <Link href="/plans" className="font-bold text-accent">
          Calendar, Plans
        </Link>{" "}
        and let them join from the link.
      </p>
      <section aria-labelledby="help-heading" className="flex flex-col gap-2 rounded-3xl bg-surface p-4">
        <h2 id="help-heading" className="text-lg">
          Getting around
        </h2>
        <p className="text-sm text-muted">New here, or showing someone else? Take the short tour of the tabs again.</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/today?tour=1" className={buttonClass("primary")}>
            Replay the tour
          </Link>
          <Link href="/about" className={buttonClass("secondary")}>
            What Copaire is about
          </Link>
        </div>
        <Link href="/rewards" className="min-h-11 content-center text-sm font-bold text-accent">
          Edit your rewards
        </Link>
      </section>
      <form action={signOut} className="flex items-center justify-between rounded-3xl bg-surface px-4 py-2 text-sm">
        <span className="text-muted">Signed in as {me.displayName}</span>
        <Button variant="quiet" type="submit">
          Sign out
        </Button>
      </form>
    </>
  );
}
