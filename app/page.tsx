import Link from "next/link";
import { GuestSignIn } from "@/components/guest-sign-in";
import { Pip } from "@/components/pip";
import { guestSignInEnabled } from "@/lib/supabase/env";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 py-12">
      <div className="flex flex-col gap-3">
        <Pip mood="hello" size={96} />
        <p className="font-display text-lg font-semibold text-accent">Copaire</p>
        <h1 className="text-4xl leading-tight">Two homes, one rhythm.</h1>
        <p className="text-lg text-muted">
          See what needs doing for your children today, mark it done with one tap, and keep a
          plain record of the care you give.
        </p>
      </div>
      <Link
        href="/sign-in"
        className="flex h-14 items-center justify-center rounded-2xl bg-accent px-6 text-lg font-extrabold text-accent-foreground transition active:scale-[0.97]"
      >
        Get started
      </Link>
      {guestSignInEnabled() ? <GuestSignIn /> : null}
      <p className="text-sm text-muted">Works on its own. The other parent can join later, or never.</p>
    </main>
  );
}
