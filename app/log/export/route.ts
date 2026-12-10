import { getHousehold } from "@/lib/data/household";
import { getLog } from "@/lib/data/log";
import { filtersFor } from "@/lib/data/log-request";
import { toLogRows } from "@/lib/data/log-view";
import { toCsv } from "@/lib/log";

/** The filtered effort log as a CSV file. Same filters as the log screen. */
export async function GET(request: Request) {
  const household = await getHousehold();
  if (household === "signed-out" || household === "no-family") {
    return new Response("Sign in to download your log.", { status: 401 });
  }
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const f = filtersFor(household, params);
  const { entries } = await getLog(household, f);
  const rows = toLogRows(entries, household.family.timeZone, { youLabel: false });

  const csv = toCsv(
    ["Date", "Done at", "What", "Category", "Children", "Done by", "Planned for", "Note", "Edited"],
    rows.map((r) => [r.day, r.doneTime, r.what, r.category, r.children, r.by, r.scheduled ?? "", r.note ?? "", r.edited ? "yes" : ""]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="copaire-log-${f.from}-to-${f.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
