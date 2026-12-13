import Link from "next/link";
import { GuestSignIn } from "@/components/guest-sign-in";
import { HowItWorks } from "@/components/game";
import { Pip } from "@/components/pip";
import { guestSignInEnabled } from "@/lib/supabase/env";

const FUN = [
  {
    title: "A family garden",
    text: "Every thing done, by either of you, grows a flower. Level it up together.",
    colour: "bg-accent-soft text-accent",
    glyph: (
      <svg width="22" height="28" viewBox="0 0 22 32" aria-hidden="true">
        <path d="M11 32V14" stroke="var(--leaf)" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="6" cy="16" rx="6" ry="4" fill="var(--leaf)" />
        <circle cx="11" cy="7" r="6" fill="#ff8fa3" />
      </svg>
    ),
  },
  {
    title: "Badges of your own",
    text: "Early bird, Every day, Hundred club. Earned for the care you give, seen only by you.",
    colour: "bg-sun-soft text-on-sun",
    glyph: (
      <svg width="24" height="24" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="22" r="18" fill="var(--sun)" />
        <path d="M24 10l3.1 6.6 7.2.8-5.4 4.9 1.5 7.1L24 25.8l-6.4 3.6 1.5-7.1-5.4-4.9 7.2-.8z" fill="#1e2233" />
      </svg>
    ),
  },
  {
    title: "A weekly goal",
    text: "It sets itself and grows with you. A missed week resets quietly.",
    colour: "bg-goal-soft text-goal",
    glyph: (
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="4" />
        <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: "Rewards you choose",
    text: "Each thing you log adds a flower to your own jar. Spend them on a foot massage, a golf day, or save for anything you like.",
    colour: "bg-sun-soft text-on-sun",
    glyph: (
      <svg width="22" height="26" viewBox="0 0 104 128" aria-hidden="true">
        <rect x="26" y="8" width="52" height="16" rx="5" fill="var(--sun)" />
        <path d="M22 30h60v6c10 6 14 16 14 28v42c0 8-6 14-14 14H22c-8 0-14-6-14-14V64c0-12 4-22 14-28z" fill="var(--accent)" />
        <circle cx="40" cy="96" r="12" fill="#ff8fa3" />
        <circle cx="66" cy="90" r="12" fill="#ffd166" />
      </svg>
    ),
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-7 px-5 py-10">
      <div className="flex flex-col gap-3">
        <Pip mood="hello" size={88} />
        <p className="font-display text-lg font-semibold text-accent">Copaire</p>
        <h1 className="text-4xl leading-tight">Share the care. See it add up.</h1>
        <p className="text-lg text-muted">
          Copaire is a shared plan for parents. See what your children need today, mark it done with one tap, and
          keep a plain record of the care each of you gives.
        </p>
      </div>

      <Link
        href="/sign-in"
        className="flex h-14 items-center justify-center rounded-2xl bg-accent px-6 text-lg font-extrabold text-accent-foreground transition active:scale-[0.97]"
      >
        Get started
      </Link>
      {guestSignInEnabled() ? <GuestSignIn /> : null}

      <HowItWorks />

      <section aria-labelledby="fun-heading" className="flex flex-col gap-3">
        <h2 id="fun-heading" className="text-lg">
          What makes it fun
        </h2>
        <ul className="flex flex-col gap-2">
          {FUN.map((f) => (
            <li key={f.title} className="flex items-center gap-3 rounded-3xl bg-surface p-4">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${f.colour}`}>{f.glyph}</span>
              <span className="flex flex-col">
                <span className="font-bold">{f.title}</span>
                <span className="text-sm text-muted">{f.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">
          You are on the same team. Copaire never ranks one parent against the other.
        </p>
      </section>

      <p className="text-sm text-muted">Works on its own. The other parent can join later, or never.</p>
      <Link href="/about" className="font-bold text-accent">
        Read what Copaire is about
      </Link>
    </main>
  );
}
