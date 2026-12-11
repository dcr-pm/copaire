# Project instructions

This file is the standing guidance for anyone, human or AI, working in this repo. Read `SPEC.md` before making product decisions.

## What this project is

A small web app for parents who share the care of their children. It shows today's responsibilities, records what each parent does with one tap, and turns that into a factual effort log and a friendly weekly recap. `SPEC.md` holds the scope, principles and milestones.

## Who you are working with

The owner is a technical project manager, not a developer. He will run commands you give him and test in the browser, but he will not review code line by line.

- Explain what you are about to do in plain language before you do it, and say why.
- Give exact, copy-ready commands and say where to run them.
- When something needs an account, key or setting, give numbered steps and say what a correct result looks like.
- After each piece of work, say how he can check it himself in the browser.
- If you are unsure about a product decision, ask one short question instead of guessing. For technical choices with an obvious default, choose and say what you chose.

## Stack

Use current stable versions. Check the official docs before using an API you are not certain about, because these tools change often.

- **Framework:** Next.js with the App Router, TypeScript in strict mode.
- **Styling:** Tailwind CSS. Keep a small set of shared components in `components/ui`.
- **Backend:** Supabase for Postgres, authentication by email magic link, and row-level security.
- **Hosting:** Vercel, with a preview deployment for every branch.
- **Tests:** Vitest for logic. Add Playwright for the main flows from milestone 2.

If one of these turns out to be a poor fit, stop and explain the trade-off before switching.

## Architecture rules

- Mobile first. Design for a 380px-wide screen, then widen.
- Keep date and recurrence logic in pure functions under `lib/`, with tests. Store times in UTC and display them in the family's time zone.
- All database access goes through a thin data layer in `lib/data`. Pages and components do not write SQL.
- Schema changes are migrations checked into `supabase/migrations`. Never change the database by hand.
- Prefer server components and server actions. Use client components only where interaction needs them.
- No new dependency without a one-line reason. Prefer the platform and the libraries already in use.

## Security and privacy

This app holds information about families and children. Treat these as hard rules.

- Row-level security is enabled on every table, with policies that limit rows to members of the same family. Add a test that proves a user from another family cannot read or write.
- The Supabase service-role key is never used in client code and never committed. Secrets live in environment variables. Keep `.env.example` up to date with names only.
- Children are stored as a first name or nickname. Do not add birthdates, photos, addresses, school names or health details.
- Completion times come from the server, not the device.
- Share links use long random tokens, store only a hash, expire, and grant access to one item only.
- No analytics or logging that includes names, notes or item titles.
- Give users a way to export and delete their family's data.

## Product rules

These come from `SPEC.md` and are easy to break by accident.

- The effort log is factual. No points, scores or ratings attached to entries. XP, points, awards and demerits are worked out from completions, never stored on log entries, and never shown in the effort log, CSV, print view, recap or Family week.
- Same team by default. Side-by-side scores, winners, weekly awards and demerits appear only in the head-to-head view, and only while both parents have friendly competition switched on. Everywhere else, never rank or compare one parent against the other.
- Copaire records expenses but never moves money. No receipt photos.
- The app must be fully useful to one parent alone.
- Marking a planned item done is one tap.
- Anything on the "Out of scope" list in `SPEC.md` stays out, even if it seems quick. If you think one of them is needed, ask first.

## Words in the interface

- Warm and plain. Sentence case everywhere. No exclamation marks.
- No legal or courtroom language. Never use "court-ready", "evidence" or "proof".
- No guilt. A broken streak resets quietly.
- Buttons start with a verb: "Mark done", "Add item", "Share recap".
- Errors say what happened and what to do next.

## Working style

- Work one milestone at a time, in the order given in `SPEC.md`. Stop at the end of each and wait for the owner to try it.
- Start each milestone by proposing a short plan and listing any questions that block you.
- Make small commits with clear messages. Work on a branch per milestone and open a pull request at the end.
- Run the type checker, linter and tests before saying something is finished. If a check fails, fix it or say plainly that it is failing and why.
- Do not delete data, reset the database, force-push or change production settings without asking first.
- Keep `docs/PROGRESS.md` current: what is done, what is next, and any decision made along the way with its reason.

## Commands

Run these in a terminal, in the project folder.

- Install: `npm install`
- Run locally: `npm run dev`, then open http://localhost:3000 (needs `.env.local`; copy `.env.example` and fill it in)
- Type check: `npm run typecheck`
- Lint: `npm run lint`
- Test: `npm test`
- Browser tests (needs the local preview running): `npm run e2e`
- Create a migration: `npx supabase migration new short_name` (then edit the new file in `supabase/migrations`)
- Apply migrations: push to `main`, or GitHub > Actions > "Apply database migrations" > Run workflow
- Local preview (needs Docker Desktop): `npm run local:start`, then `npm run local:env`, then `npm run dev`. Sign-in emails appear at http://127.0.0.1:54324. Stop with `npm run local:stop`.

## Definition of done

A piece of work is done when it meets the "Done when" line in `SPEC.md`, checks pass, it works on a phone-sized screen, it has sensible empty, loading and error states, and `docs/PROGRESS.md` is updated.
