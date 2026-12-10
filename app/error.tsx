"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12">
      <h1 className="text-2xl font-semibold">This page did not load</h1>
      <p className="text-muted">
        It may be your connection, or a problem on our side. Try again, and if it keeps happening, come back in a few
        minutes.
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
