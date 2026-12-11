"use client";

import { useState, useTransition } from "react";
import { setCompetitionAction } from "@/app/actions/game";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/** "Turn on for me" or "Switch off friendly competition". Only ever changes your own switch. */
export function CompetitionToggle({ on, variant = "button" }: { on: boolean; variant?: "button" | "link" }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const flip = () =>
    startTransition(async () => {
      const result = await setCompetitionAction(!on);
      setError(result.ok ? null : result.error);
    });
  return (
    <div className="flex flex-col gap-2">
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button variant={variant === "link" ? "quiet" : on ? "secondary" : "primary"} onClick={flip} disabled={pending}>
        {pending ? "Saving…" : on ? "Switch off friendly competition" : "Turn on for me"}
      </Button>
    </div>
  );
}
