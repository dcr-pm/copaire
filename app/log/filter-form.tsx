"use client";

import type { ChangeEvent } from "react";
import { inputClass } from "@/components/ui/field";

type Option = { id: string; label: string };

/** Person, child and category filters. Changing one reloads the list; works without JavaScript too. */
export function FilterForm({
  filters,
  people,
  kids,
  categories,
}: {
  filters: { range: string; from: string; to: string; person: string; child: string | null; category: string | null };
  people: Option[];
  kids: { id: string; name: string }[];
  categories: Option[];
}) {
  const submit = (e: ChangeEvent<HTMLSelectElement | HTMLInputElement>) => e.currentTarget.form?.requestSubmit();

  return (
    <form action="/log" className="grid grid-cols-2 gap-2">
      <input type="hidden" name="range" value={filters.range} />
      {filters.range === "custom" ? (
        <>
          <label className="flex flex-col gap-1 text-sm font-bold">
            From
            <input type="date" name="from" defaultValue={filters.from} className={inputClass} onChange={submit} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold">
            To
            <input type="date" name="to" defaultValue={filters.to} className={inputClass} onChange={submit} />
          </label>
        </>
      ) : null}
      <label className="flex flex-col gap-1 text-sm font-bold">
        Who
        <select name="person" defaultValue={filters.person} className={inputClass} onChange={submit}>
          <option value="all">Everyone</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-bold">
        Child
        <select name="child" defaultValue={filters.child ?? ""} className={inputClass} onChange={submit}>
          <option value="">All children</option>
          {kids.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name}
            </option>
          ))}
        </select>
      </label>
      <label className="col-span-2 flex flex-col gap-1 text-sm font-bold">
        What
        <select name="category" defaultValue={filters.category ?? ""} className={inputClass} onChange={submit}>
          <option value="">Everything</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <noscript>
        <button type="submit" className="col-span-2 min-h-12 rounded-2xl bg-accent font-extrabold text-accent-foreground">
          Show
        </button>
      </noscript>
    </form>
  );
}
