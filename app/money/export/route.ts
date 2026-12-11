import { getMoney } from "@/lib/data/expenses";
import { getHousehold } from "@/lib/data/household";
import { toCsv } from "@/lib/log";
import { expenseCategoryLabel } from "@/lib/money";

/** Expenses as a CSV file (EXP-7). One month with ?month=YYYY-MM, otherwise everything. */
export async function GET(request: Request) {
  const household = await getHousehold();
  if (household === "signed-out" || household === "no-family") {
    return new Response("Sign in to download your expenses.", { status: 401 });
  }
  const month = new URL(request.url).searchParams.get("month");
  const valid = month && /^\d{4}-\d{2}$/.test(month) ? month : null;
  const { expenses } = await getMoney(household);
  const list = valid ? expenses.filter((e) => e.spentOn.startsWith(valid)) : expenses;
  const name = (id: string) => household.members.find((m) => m.id === id)?.displayName ?? "";
  const kids = (ids: string[]) => ids.map((id) => household.children.find((c) => c.id === id)?.name ?? "").filter(Boolean).join(", ");

  const csv = toCsv(
    ["Date", "What", "Category", "Children", "Paid by", "Amount", "Note"],
    list.map((e) => [
      e.spentOn,
      e.description ?? expenseCategoryLabel(e.category),
      expenseCategoryLabel(e.category),
      kids(e.childIds),
      name(e.paidBy),
      (e.amountCents / 100).toFixed(2),
      e.edited ? "edited" : "",
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="copaire-expenses-${valid ?? "all"}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
