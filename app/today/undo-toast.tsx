"use client";

import { useEffect, useState, useTransition } from "react";
import { undoAction } from "@/app/actions/today";
import { CheckIcon } from "@/components/ui/icons";

export type Toast = { key: number; completionId: string; message: string };

const UNDO_SECONDS = 10;

/** The small confirmation after marking something done, with a 10-second undo. */
export function UndoToast({
  toast,
  onClose,
  onError,
}: {
  toast: Toast;
  onClose: () => void;
  onError: (message: string | null) => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(UNDO_SECONDS);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      const left = UNDO_SECONDS - Math.floor((Date.now() - started) / 1000);
      if (left <= 0) {
        clearInterval(timer);
        onClose();
      } else {
        setSecondsLeft(left);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [toast.key, onClose]);

  const undo = () =>
    startTransition(async () => {
      const result = await undoAction(toast.completionId);
      if (!result.ok) onError(result.error);
      onClose();
    });

  return (
    <div
      role="status"
      className="toast-in flex items-center justify-between gap-3 rounded-2xl bg-foreground py-2 pr-2 pl-4 text-background shadow-lg"
    >
      <span className="flex items-center gap-2 font-medium">
        <CheckIcon />
        {toast.message}
      </span>
      <button
        type="button"
        onClick={undo}
        disabled={pending}
        className="min-h-11 shrink-0 rounded-xl bg-sun px-4 font-extrabold text-[#1e2233]"
      >
        {pending ? "Undoing…" : `Undo (${secondsLeft})`}
      </button>
    </div>
  );
}
