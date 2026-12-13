import { viewSharedPlan } from "@/lib/data/plans";
import { categoryLabel } from "@/lib/categories";
import { buildCalendar, icsFileName } from "@/lib/ics";

/** The shared plan as a calendar file, for the other parent. Same link rules as the plan page. */
export async function GET(_request: Request, ctx: RouteContext<"/plan/[token]/calendar">) {
  const { token } = await ctx.params;
  const plan = await viewSharedPlan(token);
  if (!plan) return new Response("This link has expired or was switched off.", { status: 404 });
  const ics = buildCalendar(
    plan.title,
    plan.items.map((i, n) => ({
      uid: `${plan.startsOn}-${n}-${i.startsAt.getTime()}`,
      title: i.title ?? categoryLabel(i.category),
      start: i.startsAt,
      description: [i.who, i.children.join(", ")].filter(Boolean).join(" · ") || undefined,
    })),
  );
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFileName(plan.title)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
