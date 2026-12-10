import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getHousehold } from "@/lib/data/household";
import { localDate, localTime } from "@/lib/time";
import { Skeleton } from "@/components/ui/skeleton";
import { NewItemForm } from "./new-item-form";

export const metadata: Metadata = { title: "Add item · Copaire" };

export default function NewItemPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Add item</h1>
        <Link href="/today" className="min-h-11 content-center px-2 text-accent">
          Cancel
        </Link>
      </div>
      <Suspense fallback={<Skeleton rows={4} />}>
        <NewItemContent />
      </Suspense>
    </main>
  );
}

async function NewItemContent() {
  const household = await getHousehold();
  if (household === "signed-out") redirect("/sign-in");
  if (household === "no-family") redirect("/setup");

  const tz = household.family.timeZone;
  const now = new Date();
  // Suggest the next whole hour, today.
  const hour = Math.min(Number(localTime(now, tz).slice(0, 2)) + 1, 23);

  return (
    <NewItemForm
      kids={household.children}
      parents={household.members.map((m) => ({ id: m.id, label: m.isMe ? `Me (${m.displayName})` : m.displayName }))}
      myId={household.me.id}
      defaultDate={localDate(now, tz)}
      defaultTime={`${String(hour).padStart(2, "0")}:00`}
    />
  );
}
