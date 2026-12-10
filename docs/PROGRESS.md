# Progress

## Design refresh, step 1: the new look on existing screens

Status: built on branch `claude/design-refresh`, waiting for the owner to try the preview. Design canvas: https://claude.ai/artifact/HVQVCUdJPoxxngbokwi5og

### Done

- New colours (cool paper background, teal accent, sunny yellow) with a matching dark mode, all as tokens in `app/globals.css`.
- Fonts: Fredoka for headings, Nunito for text, loaded with Next's built-in font loader and served from our own site.
- Pip, the family helper (`components/pip.tsx`): on the start page, sign-in, setup and Today. Pip hops once when something is marked done or logged, and looks happy when the day is done.
- Family garden on Today (`components/garden.tsx`): one flower for each thing done today, by anyone. No database change; it counts today's done items.
- Today restyled to match the design: time tiles, compact "Mark done", tick when done, yellow Undo button, dashed "Did something else".
- Buttons, fields, choice chips and notices restyled in `components/ui`.
- All motion is switched off when the phone asks for reduced motion.

### Next

- Owner tries the preview on a phone.
- Then milestone 2 (repeating items, calendar, effort log, recap) in the new style.
- Then personal goals and the care time timer, after adding them to `SPEC.md`.

## Milestone 1: Foundation and Today

Status: done. Live at https://copaire-s9x2.vercel.app. Owner signed up, signed in and accepted milestone 1 on 2026-12-10, keeping sign-in as it is (guest sign-in left off). Merged into `main`.

### Done

- Next.js 16 app (App Router, TypeScript strict, Tailwind 4), mobile first at 380px.
- Database migration `supabase/migrations/20261201000000_milestone1_core.sql`: `family`, `member`, `child`, `item` (one-off), `completion`.
- Row-level security on every table, limited to members of the same family. Anonymous visitors get nothing.
- Tests prove another family cannot read, write, change or delete rows, cannot point items at another family's child or parent, and that completion times come from the server (`tests/db/rls.test.ts`).
- Sign-in by email magic link (`/sign-in`, `/auth/confirm`). Signed-out visitors are sent to sign-in.
- First-run setup (`/setup`): your name, children, optional placeholder for the other parent. Time zone taken from the device.
- Today (`/today`): today's items in time order, one-tap "Mark done", 10-second undo, "Did something else" quick-add in three taps, "Also done today", next three upcoming items, empty, loading and error states.
- Add item (`/items/new`): one-off item for any date.
- Local preview: `npm run local:start`, `npm run local:env`, `npm run dev` runs the whole app on your computer with a private copy of Supabase. No accounts needed.
- GitHub Actions: checks on every push; "Apply database migrations" on demand and on main.

### Next

Online setup, where we stopped on 2026-12-10:

- [x] Vercel connected to GitHub and deploying.
- [x] Supabase project created (Canada Central).
- [x] GitHub secrets set: `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`, `SUPABASE_ACCESS_TOKEN` (legacy `sbp_` token, 30 days).
- [x] "Apply database migrations" workflow green (run 7): all tables and security rules are in Supabase.
- [x] Vercel: Supabase URL and key set (key saved as `NEXT_PUBLIC_SUPABASE_ANON_KEY`, which the app accepts). Live address: https://copaire-s9x2.vercel.app
- [ ] Vercel: set the production branch back to `main` now that milestone 1 is merged (owner, in Vercel settings).
- [ ] Vercel: delete the duplicate project `copaire`; keep `copaire-s9x2` (it has the settings).
- [x] Supabase: Site URL and redirect URLs set.
- [ ] Supabase email templates: locked on the free built-in sender. Default links work when opened in the same browser. Unlocks with a custom email sender (below).
- [x] Live site checked; owner signed up and signed in.
- [x] Owner accepted milestone 1 (2026-12-10).
- [x] GitHub: default branch switched to `main`.
- [ ] Before real families: switch off guest sign-in (`ALLOW_GUEST_SIGN_IN`).
- [ ] Before the five test parents: make the repo private and set up a custom email sender.
- Next: design refresh of the existing screens, then milestone 2 in the new style (owner approved 2026-12-10).

### Decisions

| Decision | Why |
| --- | --- |
| Project and package named `copaire` | Owner chose it over the placeholder `coparent-app`. |
| Repo stays public for now | Owner's call, to make testing easy. No secrets are committed. Revisit before real families use it. |
| Marking another parent's item done records you as the doer | That is the fact. The item still shows who was responsible. Confirmed by owner. |
| Undo covers both "Mark done" and quick-add | Same mistake, same fix. Confirmed by owner. |
| The server accepts an undo for 30 seconds; the button shows 10 | Allows for a slow connection without letting old entries be silently removed. |
| `family.time_zone` column added (not in the spec's data model) | "Today" must mean today where the family lives. Guessed from the device at setup, Toronto as fallback. |
| One family per account in version 1 | Keeps sign-in and access rules simple. Enforced in the database. |
| An item can be completed once | Prevents double taps creating two entries. Enforced by a unique index. |
| Only the person who recorded a completion can remove it | Matches the spec's edit rule and keeps the record factual. |
| Quick-add saves when you tap the child | Keeps it to three taps: open, what, which child. An optional note can be added before tapping the child. |
| Family data is never cached on the server | Privacy, and the Today screen must always be current. |
| Database changes are applied by a GitHub Action, not by hand | Follows the "migrations only" rule, and this build workspace cannot reach Supabase directly. |
| Magic link uses the `token_hash` email template | The default link only works in the same browser that asked for it; phones often open email links in a different one. |
| PGlite (Postgres in the test process) for database tests | The row-level security test runs anywhere with `npm test`, with no database to install. |
| Expo is the chosen route if we later build a native phone app | Same language as this project, no Android Studio or Xcode needed, and the Supabase backend carries over. Not in version 1: the web beta comes first. |
| Migration workflow uses `--remote` and pins Supabase CLI 3.5.0 | Newer CLI versions default to a local database; pinning stops surprise breakage. |
| Migration workflow strips pasted spaces and checks the token starts with `sbp_` | Pasting mistakes were the main setup problem; the check names the fix in plain words. |
| "Try it without email" guest sign-in, behind `ALLOW_GUEST_SIGN_IN` | Owner asked for easier testing. Uses Supabase guest (anonymous) accounts, so the family privacy rules still apply. Switch off before real families use the app. |
| Dates handled with the built-in `Intl` API, no date library | Fewer dependencies; covered by tests including daylight-saving changes. |
| Gamification direction: "same team" plus personal goals (design only, not built yet) | Owner chose it on 2026-12-10 from three options. Works when one parent is not interested, and keeps the rule against ranking parents. No leaderboard. Design canvas: https://claude.ai/artifact/HVQVCUdJPoxxngbokwi5og |
| Care time timer: optional and private (design only, not built yet) | Owner chose it on 2026-12-10. Each parent sees only their own total; every session is a factual entry in the effort log (who, which kids, start and end from the server) and is included in the log download. No side-by-side totals. |

### New dependencies

- `@supabase/supabase-js`, `@supabase/ssr`: database and sign-in (stack choice).
- `server-only`: stops database code from being sent to the browser by mistake.
- `vitest`: tests (stack choice).
- `@electric-sql/pglite`: in-process Postgres so the security tests run without installing a database.
- `supabase` (CLI): create migrations and run a local Supabase.

### Known limits

- Sign-in links must be opened in the same browser that asked for them, until a custom email sender lets us switch to the `token_hash` template.
- Supabase's built-in email sender allows only a few sign-in emails per hour. Fine for one tester; set up a custom email sender (for example Resend) before inviting the five test parents.
- There is no screen yet to rename children or add the other parent after setup. Planned with the calendar in milestone 2 unless the owner wants it sooner.
