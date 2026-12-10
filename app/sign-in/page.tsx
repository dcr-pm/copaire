import { Suspense } from "react";
import type { Metadata } from "next";
import { GuestSignIn } from "@/components/guest-sign-in";
import { Pip } from "@/components/pip";
import { guestSignInEnabled } from "@/lib/supabase/env";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in · Copaire" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-12">
      <div className="flex flex-col gap-2">
        <Pip mood="hello" size={72} />
        <h1 className="text-3xl">Sign in</h1>
        <p className="text-muted">We will email you a link. No password needed.</p>
      </div>
      <Suspense fallback={<SignInForm linkError={false} />}>
        <SignInWithParams searchParams={searchParams} />
      </Suspense>
      {guestSignInEnabled() ? <GuestSignIn /> : null}
    </main>
  );
}

async function SignInWithParams({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const params = await searchParams;
  return <SignInForm linkError={params.error === "link"} />;
}
