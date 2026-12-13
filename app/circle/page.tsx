import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCircle, getCircleView } from "@/lib/data/circle";
import { Skeleton } from "@/components/ui/skeleton";
import { CircleScreen } from "./circle-screen";

export const metadata: Metadata = { title: "Family circle · Copaire" };

export default function CirclePage({ searchParams }: PageProps<"/circle">) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
          <Skeleton rows={4} />
        </main>
      }
    >
      <CircleContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CircleContent({ searchParams }: Pick<PageProps<"/circle">, "searchParams">) {
  const circle = await getCircle();
  if (circle === "signed-out") redirect("/sign-in");
  if (circle === "none") redirect("/setup");
  const [view, params] = await Promise.all([getCircleView(circle), searchParams]);
  const notice =
    params.joined === "1"
      ? `Welcome to the family circle, ${circle.me.name}.`
      : params.drawn === "1"
        ? "Your drawing is in the feed."
        : null;
  return <CircleScreen view={view} notice={notice} />;
}
