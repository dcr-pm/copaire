import { getHousehold } from "@/lib/data/household";
import { getPlan } from "@/lib/data/plans";
import { categoryLabel } from "@/lib/categories";
import { buildCalendar, icsFileName } from "@/lib/ics";

/** One plan as a calendar file, for Google Calendar, Apple Calendar and others. */
export async function GET(_request: Request, ctx: RouteContext<"/plans/[id]/calendar">) {
  const household = await getHousehold();
  if (household === "signed-out" || household === "no-family") {
    return new Response("Sign in to download this plan.", { status: 401 });
  }
  const { id } = await ctx.params;
  const plan = /^[0-9a-f-]{36}$/.test(id) ? await getPlan(household, id) : null;
  if (!plan) return new Response("That plan no longer exists.", { status: 404 });
  const ics = buildCalendar(
    plan.title,
    plan.list.map((i) => ({
      uid: i.id,
      title: i.title ?? categoryLabel(i.category),
      start: i.startsAt,
      description: i.who ? `${i.who === "You" ? household.me.displayName : i.who} · from Copaire` : "From Copaire",
    })),
  );
  return calendarResponse(ics, plan.title);
}

function calendarResponse(ics: string, title: string): Response {
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFileName(title)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
