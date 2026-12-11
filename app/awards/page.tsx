import type { Metadata } from "next";
import { AppNav } from "@/components/app-nav";

export const metadata: Metadata = { title: "Awards · Copaire" };

// Personal badges arrive in step 4 of milestone 2.5.
export default function AwardsPage() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <h1 className="text-3xl">Awards</h1>
        <div className="flex flex-col gap-2 rounded-3xl border-2 border-dashed border-border p-5">
          <p className="font-bold">Your badges are on their way.</p>
          <p className="text-muted">Badges you earn will show here, with the date you earned each one.</p>
        </div>
      </main>
      <AppNav current="awards" />
    </>
  );
}
