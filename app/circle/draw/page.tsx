import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCircle } from "@/lib/data/circle";
import { drawingPrompt } from "@/lib/circle";
import { localDate } from "@/lib/time";
import { ChevronIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { DrawBoard } from "./draw-board";

export const metadata: Metadata = { title: "Draw · Copaire" };

export default function DrawPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 pt-8 pb-12">
      <Link href="/circle" className="flex min-h-11 items-center gap-1 self-start font-bold text-accent">
        <ChevronIcon dir="left" /> Family circle
      </Link>
      <Suspense fallback={<Skeleton rows={3} />}>
        <DrawContent />
      </Suspense>
    </main>
  );
}

async function DrawContent() {
  const circle = await getCircle();
  if (circle === "signed-out") redirect("/sign-in");
  if (circle === "none") redirect("/setup");
  const prompt = drawingPrompt(localDate(new Date(), circle.timeZone));
  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-bold text-muted">Today&apos;s drawing</p>
        <h1 className="text-2xl leading-tight">{prompt}</h1>
      </div>
      <DrawBoard prompt={prompt} />
    </>
  );
}
