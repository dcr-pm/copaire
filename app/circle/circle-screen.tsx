import Link from "next/link";
import { leaveCircleAction } from "@/app/actions/circle";
import { signOut } from "@/app/actions/auth";
import type { CirclePost, CircleView } from "@/lib/data/circle";
import { drawingPrompt, kindLabel, postTimeLabel } from "@/lib/circle";
import { AppNav } from "@/components/app-nav";
import { DrawingView } from "@/components/drawing";
import { GardenLevelBar } from "@/components/game";
import { Pip } from "@/components/pip";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { CircleForm } from "./circle-form";

/** The family circle: streak, garden boost, weekly challenge, today's drawing and the feed. */
export function CircleScreen({ view, notice }: { view: CircleView; notice: string | null }) {
  const circle = view.circle;
  const parent = circle.me.isParent;

  return (
    <>
      <main className={`mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 ${parent ? "pb-28" : "pb-12"}`}>
        <header className="flex items-center gap-3">
          <Pip mood={view.streak > 0 ? "happy" : "hello"} size={56} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl leading-tight">Family circle</h1>
            <p className="text-sm text-muted">
              Private to your family · {view.people.length} {view.people.length === 1 ? "person" : "people"}
            </p>
          </div>
          {parent ? (
            <Link href="/circle/invite" className={buttonClass("primary", "shrink-0 px-4 text-sm")}>
              Invite
            </Link>
          ) : null}
        </header>

        {notice ? <Notice>{notice}</Notice> : null}

        {parent && view.people.every((p) => p.isParent) ? (
          <section className="flex flex-col items-start gap-3 rounded-3xl border-2 border-dashed border-border p-5">
            <p className="font-bold">Bring in the people who help</p>
            <p className="text-sm text-muted">
              Invite a grandparent, a sitter or an older child. One invite is enough to start. They see this circle only,
              never your log or calendar.
            </p>
            <Link href="/circle/invite" className={buttonClass("secondary")}>
              Invite someone
            </Link>
          </section>
        ) : null}

        <Streak view={view} />
        <GardenCard view={view} />
        <ChallengeCard view={view} />
        <DrawingCard view={view} />
        <Feed view={view} />

        {!parent ? (
          <section className="flex flex-col gap-2 rounded-3xl bg-surface p-4 text-sm">
            <p className="text-muted">
              Signed in as {circle.me.name} · {kindLabel(circle.me.kind)}
            </p>
            <div className="flex flex-wrap gap-2">
              <form action={signOut}>
                <Button variant="quiet" type="submit">
                  Sign out
                </Button>
              </form>
              <details className="w-full">
                <summary className="min-h-11 cursor-pointer content-center px-2 font-bold text-muted">Leave the circle</summary>
                <form action={leaveCircleAction} className="flex flex-col gap-2 px-2 pt-2">
                  <p>Leaving removes your posts and drawings. A parent can invite you again later.</p>
                  <Button variant="secondary" type="submit">
                    Leave the circle
                  </Button>
                </form>
              </details>
            </div>
          </section>
        ) : null}
      </main>
      {parent ? <AppNav current="circle" /> : null}
    </>
  );
}

function Streak({ view }: { view: CircleView }) {
  const n = view.streak;
  return (
    <section aria-label="Family streak" className="flex items-center gap-3 rounded-3xl bg-goal-soft p-4">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface text-xl font-extrabold text-goal">
        {n}
      </span>
      <p className="leading-snug">
        <span className="font-bold">{n === 0 ? "Start a family streak today" : `${n}-day family streak`}</span>
        <br />
        <span className="text-sm text-muted">Any post, water, check-in or logged care from anyone keeps it going.</span>
      </p>
    </section>
  );
}

function GardenCard({ view }: { view: CircleView }) {
  return (
    <section aria-labelledby="boost-heading" className="flex flex-col gap-3 rounded-3xl bg-surface p-4">
      <h2 id="boost-heading" className="text-lg">
        Garden boost
      </h2>
      <GardenLevelBar garden={view.garden} counts="Every bit of care the parents log counts." />
      <p className="text-sm text-muted">
        Everyone can water the shared garden once a day.{" "}
        {view.loggedToday
          ? "Today's care is logged, so today's waters add flowers."
          : "Waters add flowers once today's care is logged."}
        {view.watersToday > 0 ? ` ${view.watersToday} ${view.watersToday === 1 ? "water" : "waters"} so far today.` : ""}
      </p>
      {view.wateredToday ? (
        <p className="font-bold">You watered the garden today.</p>
      ) : (
        <CircleForm>
          <Button type="submit" name="op" value="water">
            Water the garden
          </Button>
        </CircleForm>
      )}
    </section>
  );
}

function ChallengeForm({ title, days, label }: { title?: string; days?: number; label: string }) {
  return (
    <CircleForm>
      <Field label="Challenge">
        <Input name="title" defaultValue={title} maxLength={80} placeholder="Screen-free dinner" autoComplete="off" required />
      </Field>
      <Field label="Days this week">
        <select name="days" defaultValue={String(days ?? 3)} className="min-h-12 rounded-2xl border-2 border-border bg-surface px-4">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <option key={d} value={d}>
              {d} {d === 1 ? "day" : "days"}
            </option>
          ))}
        </select>
      </Field>
      <Button type="submit" name="op" value="challenge" variant="secondary">
        {label}
      </Button>
    </CircleForm>
  );
}

function ChallengeCard({ view }: { view: CircleView }) {
  const c = view.challenge;
  const parent = view.circle.me.isParent;
  return (
    <section aria-labelledby="challenge-heading" className="flex flex-col gap-3 rounded-3xl bg-surface p-4">
      <h2 id="challenge-heading" className="text-lg">
        This week&apos;s family challenge
      </h2>
      {c ? (
        <>
          <p className="text-xl font-extrabold leading-snug">{c.title}</p>
          <div
            className="h-3 overflow-hidden rounded-full bg-goal-soft"
            role="progressbar"
            aria-label="Challenge progress"
            aria-valuemin={0}
            aria-valuemax={c.progress.target}
            aria-valuenow={Math.min(c.progress.days, c.progress.target)}
          >
            <div
              className="shimmer h-full rounded-full bg-goal transition-[width] duration-700"
              style={{ width: `${Math.max(Math.min(c.progress.days / c.progress.target, 1) * 100, 3)}%` }}
            />
          </div>
          <p className="text-sm">
            {c.progress.done
              ? `Done as a family: ${c.progress.days} of ${c.progress.target} days.`
              : `${c.progress.days} of ${c.progress.target} days so far, together.`}
            {c.todayNames.length > 0 ? <span className="text-muted"> Checked in today: {c.todayNames.join(", ")}.</span> : null}
          </p>
          {c.checkedInToday ? (
            <p className="font-bold text-goal">You checked in today.</p>
          ) : (
            <CircleForm>
              <Button type="submit" name="op" value={`check-in:${c.id}`}>
                Check in today
              </Button>
            </CircleForm>
          )}
          {parent ? (
            <details>
              <summary className="min-h-11 cursor-pointer content-center text-sm font-bold text-accent">Change challenge</summary>
              <ChallengeForm title={c.title} days={c.progress.target} label="Save challenge" />
            </details>
          ) : null}
        </>
      ) : parent ? (
        <>
          <p className="text-sm text-muted">
            Pick one small thing to do together this week, like a screen-free dinner or a walk after school. Everyone checks in
            on the days it happens.
          </p>
          <ChallengeForm label="Set challenge" />
        </>
      ) : (
        <p className="text-sm text-muted">No challenge this week yet. A parent can set one.</p>
      )}
    </section>
  );
}

function DrawingCard({ view }: { view: CircleView }) {
  return (
    <section aria-labelledby="draw-heading" className="flex flex-col gap-2 rounded-3xl bg-accent-soft p-4">
      <h2 id="draw-heading" className="text-lg">
        Today&apos;s drawing
      </h2>
      <p className="text-xl font-extrabold leading-snug">{drawingPrompt(view.today)}</p>
      <p className="text-sm">A new idea every day, for the kids or anyone. It goes to the circle feed.</p>
      {view.drewToday ? <p className="text-sm font-bold">You drew today. You can draw another.</p> : null}
      <Link href="/circle/draw" className={buttonClass("primary", "self-start")}>
        Draw it
      </Link>
    </section>
  );
}

function Feed({ view }: { view: CircleView }) {
  const now = new Date();
  return (
    <section aria-labelledby="feed-heading" className="flex flex-col gap-3">
      <h2 id="feed-heading" className="text-lg">
        Family feed
      </h2>
      <CircleForm className="rounded-3xl bg-surface p-4" quiet>
        <Field label="Share with the circle" hint="Only people in your family circle see this.">
          <Textarea name="body" maxLength={500} placeholder="Mia lost her first tooth today." required />
        </Field>
        <Button type="submit" name="op" value="post" className="self-start">
          Post
        </Button>
      </CircleForm>
      {view.posts.length === 0 ? (
        <p className="rounded-3xl border-2 border-dashed border-border p-5 text-muted">
          Nothing here yet. Say hello, or share something from today.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {view.posts.map((p) => (
            <li key={p.id}>
              <PostCard post={p} time={postTimeLabel(p.createdAt, now, view.circle.timeZone)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PostCard({ post, time }: { post: CirclePost; time: string }) {
  const who = post.author ? (post.author.isMe ? "You" : post.author.name) : "Someone";
  return (
    <article className="flex flex-col gap-2 rounded-3xl bg-surface p-4">
      <p className="text-sm">
        <span className="font-bold">{who}</span>
        <span className="text-muted">
          {post.author && !post.author.isMe ? ` · ${kindLabel(post.author.kind)}` : ""} · {time}
        </span>
      </p>
      {post.kind === "drawing" && post.drawing ? (
        <>
          {post.prompt ? <p className="text-sm font-bold">{post.prompt}</p> : null}
          <DrawingView strokes={post.drawing} label={post.prompt ? `Drawing: ${post.prompt}` : "A drawing"} />
        </>
      ) : (
        <p className="whitespace-pre-line break-words">{post.body}</p>
      )}
      {post.canDelete ? (
        <CircleForm quiet className="items-end">
          <Button type="submit" name="op" value={`delete-post:${post.id}`} variant="quiet" className="text-sm">
            Delete post
          </Button>
        </CircleForm>
      ) : null}
    </article>
  );
}
