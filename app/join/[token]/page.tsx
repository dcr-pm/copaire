import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { skipJoinAction, startJoinAction } from "@/app/actions/circle";
import { getSession } from "@/lib/data/session";
import { getCircle, previewInvite } from "@/lib/data/circle";
import { isJoinToken } from "@/lib/join-cookie";
import { kindLabel } from "@/lib/circle";
import { Pip } from "@/components/pip";
import { Button, buttonClass } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Join a family circle · Copaire", robots: { index: false } };

export default function JoinPage({ params }: PageProps<"/join/[token]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-12">
      <Pip mood="hello" size={72} />
      <Suspense fallback={<Skeleton rows={2} />}>
        <JoinContent params={params} />
      </Suspense>
    </main>
  );
}

async function JoinContent({ params }: Pick<PageProps<"/join/[token]">, "params">) {
  const { token } = await params;
  const valid = isJoinToken(token);
  const session = await getSession();

  if (!session) {
    return (
      <>
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl">You&apos;re invited to a family circle</h1>
          <p className="text-muted">
            Copaire is a private space for one family. In the circle you see family news and drawings, water the shared garden
            and join a small weekly challenge. Sign in with your email to join. No password needed.
          </p>
        </div>
        {valid ? (
          <form action={startJoinAction}>
            <input type="hidden" name="token" value={token} />
            <Button type="submit" className="w-full">
              Sign in to join
            </Button>
          </form>
        ) : (
          <Expired />
        )}
      </>
    );
  }

  const circle = await getCircle();
  if (circle !== "none" && circle !== "signed-out") {
    return (
      <>
        <h1 className="text-3xl">You&apos;re already in a family circle</h1>
        <p className="text-muted">For now an account can belong to one family.</p>
        <Link href="/circle" className={buttonClass("primary")}>
          Go to your circle
        </Link>
      </>
    );
  }

  const invite = valid ? await previewInvite(token) : null;
  if (!invite) {
    return (
      <>
        <Expired />
        <SkipJoin />
      </>
    );
  }
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl">Join {invite.inviterName}&apos;s family circle</h1>
        <p className="text-muted">
          You&apos;re invited as {invite.label} ({kindLabel(invite.kind).toLowerCase()}). You&apos;ll see the family feed,
          the garden and the games. The family&apos;s own log and calendar stay private to the parents.
        </p>
      </div>
      <JoinForm token={token} name={invite.label} />
      <SkipJoin />
    </>
  );
}

function SkipJoin() {
  return (
    <form action={skipJoinAction}>
      <Button type="submit" variant="quiet">
        Set up my own family instead
      </Button>
    </form>
  );
}

function Expired() {
  return (
    <>
      <h1 className="text-3xl">This invite doesn&apos;t work any more</h1>
      <p className="text-muted">It may have expired or been used already. Ask the parent who sent it for a new link.</p>
    </>
  );
}
