import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCircle, getCircleView, listPendingInvites } from "@/lib/data/circle";
import { CIRCLE_LIMIT, kindLabel } from "@/lib/circle";
import { AppNav } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { ChevronIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { CircleForm } from "../circle-form";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Invite · Copaire" };

export default function InvitePage() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <Link href="/circle" className="flex min-h-11 items-center gap-1 self-start font-bold text-accent">
          <ChevronIcon dir="left" /> Family circle
        </Link>
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl">Invite someone</h1>
          <p className="text-muted">
            Grandparents, a sitter or an older child can join your family circle. They see the circle feed, the garden and the
            games. They never see your log, calendar or settings.
          </p>
        </div>
        <Suspense fallback={<Skeleton rows={3} />}>
          <InviteContent />
        </Suspense>
      </main>
      <AppNav current="circle" />
    </>
  );
}

async function InviteContent() {
  const circle = await getCircle();
  if (circle === "signed-out") redirect("/sign-in");
  if (circle === "none") redirect("/setup");
  if (!circle.me.isParent) redirect("/circle");
  const [view, invites] = await Promise.all([getCircleView(circle), listPendingInvites(circle)]);
  const members = view.people.filter((p) => !p.isParent);

  return (
    <>
      {members.length >= CIRCLE_LIMIT ? (
        <p className="rounded-3xl bg-surface p-4">Your circle is full. Remove someone below to invite someone new.</p>
      ) : (
        <InviteForm />
      )}

      <section aria-labelledby="open-heading" className="flex flex-col gap-2">
        <h2 id="open-heading" className="text-lg">
          Open invites
        </h2>
        {invites.length === 0 ? (
          <p className="text-muted">No open invites.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-3xl bg-surface">
            {invites.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1">
                  <span className="font-bold">{i.label}</span>
                  <span className="text-sm text-muted"> · {kindLabel(i.kind)}</span>
                </span>
                <CircleForm quiet>
                  <Button type="submit" name="op" value={`cancel-invite:${i.id}`} variant="quiet" className="text-sm">
                    Cancel invite
                  </Button>
                </CircleForm>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="members-heading" className="flex flex-col gap-2">
        <h2 id="members-heading" className="text-lg">
          In your circle
        </h2>
        {members.length === 0 ? (
          <p className="text-muted">Nobody has joined yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-3xl bg-surface">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1">
                  <span className="font-bold">{m.name}</span>
                  <span className="text-sm text-muted"> · {kindLabel(m.kind)}</span>
                </span>
                <details className="text-right">
                  <summary className="min-h-11 cursor-pointer content-center px-2 text-sm font-bold text-accent">Remove</summary>
                  <CircleForm quiet className="items-end pt-1">
                    <p className="text-sm text-muted">Their posts and drawings go too.</p>
                    <Button type="submit" name="op" value={`remove:${m.id}`} variant="secondary" className="text-sm">
                      Remove {m.name}
                    </Button>
                  </CircleForm>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
