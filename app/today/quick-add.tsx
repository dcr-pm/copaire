"use client";

import { useEffect, useState, useTransition } from "react";
import { quickAddAction } from "@/app/actions/today";
import { CATEGORIES, type CategoryKey } from "@/lib/categories";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import type { Toast } from "./undo-toast";

/**
 * "Did something else": pick what, then tap the child to save.
 * Opening this is tap one, the category is tap two, the child is tap three.
 */
export function QuickAdd({
  kids,
  onClose,
  onSaved,
  onError,
}: {
  kids: { id: string; name: string }[];
  onClose: () => void;
  onSaved: (t: Omit<Toast, "key">) => void;
  onError: (message: string | null) => void;
}) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number] | null>(null);
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = (key: CategoryKey, label: string, childIds: string[]) =>
    startTransition(async () => {
      const result = await quickAddAction({ category: key, childIds, note });
      if (result.ok) onSaved({ completionId: result.value.id, message: `${label} logged · +${result.value.xp} XP` });
      else {
        onError(result.error);
        onClose();
      }
    });

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-add-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="quick-add-title" className="text-xl font-semibold">
            {category ? `${category.label}: which child?` : "What did you do?"}
          </h2>
          <Button variant="quiet" onClick={category ? () => setCategory(null) : onClose}>
            {category ? "Back" : "Close"}
          </Button>
        </div>

        {!category ? (
          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setCategory(c)}
                className="min-h-14 rounded-xl border border-border bg-surface px-3 text-left font-medium active:scale-[0.98]"
              >
                {c.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {kids.map((k) => (
              <Button
                key={k.id}
                disabled={pending}
                className="min-h-14 w-full text-lg"
                onClick={() => save(category.key, category.label, [k.id])}
              >
                {kids.length === 1 ? `Save for ${k.name}` : k.name}
              </Button>
            ))}
            {kids.length > 1 ? (
              <Button
                variant="secondary"
                disabled={pending}
                className="min-h-14 w-full"
                onClick={() => save(category.key, category.label, kids.map((k) => k.id))}
              >
                All children
              </Button>
            ) : null}
            {showNote ? (
              <label className="flex flex-col gap-1.5">
                <span className="font-medium">Note (optional)</span>
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} autoFocus />
                <span className="text-sm text-muted">Add the note first, then tap the child to save.</span>
              </label>
            ) : (
              <Button variant="quiet" className="self-start" onClick={() => setShowNote(true)}>
                Add a note
              </Button>
            )}
            {pending ? <p className="text-muted" role="status">Saving…</p> : null}
          </div>
        )}
      </div>
    </div>
  );
}
