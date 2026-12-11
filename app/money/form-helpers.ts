import type { Household } from "@/lib/data/types";

export function payersFor(household: Household): { id: string; label: string }[] {
  return [
    { id: household.me.id, label: "You" },
    ...household.members.filter((m) => !m.isMe).map((m) => ({ id: m.id, label: m.displayName })),
  ];
}

export function currencySymbol(currency: string): string {
  const part = new Intl.NumberFormat("en-CA", { style: "currency", currency, currencyDisplay: "narrowSymbol" })
    .formatToParts(0)
    .find((p) => p.type === "currency");
  return part?.value ?? currency;
}
