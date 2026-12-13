import Link from "next/link";
import type { Metadata } from "next";
import { signOut } from "@/app/actions/auth";
import { Pip } from "@/components/pip";
import { Button, buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "You left the circle · Copaire" };

export default function LeftPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5 px-5 py-12">
      <Pip mood="hello" size={64} />
      <h1 className="text-3xl">You left the family circle</h1>
      <p className="text-muted">Your posts and drawings were removed. If a parent sends you a new invite, you can join again.</p>
      <div className="flex flex-wrap gap-2">
        <form action={signOut}>
          <Button type="submit">Sign out</Button>
        </form>
        <Link href="/" className={buttonClass("secondary")}>
          Go to the start page
        </Link>
      </div>
    </main>
  );
}
