# Progress

## Milestone 2.5: game layer and expenses

Status: built on branch `milestone-2.5`, waiting for the owner to apply the migration and try it. Checks pass locally.

### Done

- SPEC.md: Milestone 2.5 section, new PR-3, PR-6 and PR-10 wording, 2.5 in the milestones list. Milestone 3 gains "invite the other parent to join". CLAUDE.md product rules updated to match.
- Database migration `20261211000000_milestone2_5_game_and_money.sql` (additive): game settings on `family` and `member`, and new tables `expense`, `settlement`, `badge_award`, `care_session`. Row-level security on each, with cross-family tests (`tests/db/milestone2_5.test.ts`).
- XP and levels (`lib/xp.ts`): worked out from completions when a screen is drawn, never stored. Today has a hero card with Pip, level, XP bar and streak; items show "+10 XP, +5 on time"; marking done says "Marked done · +15 XP".
- New bottom bar: Today, Scores, Money, Awards, Family. Calendar and the effort log open from Today's header; the recap opens from Scores.
- Same team (`lib/team.ts`): family goal ring on Today; Scores shows the goal, this week by category, family streak and goals hit in the last 8 weeks.
- Awards (`lib/badges.ts`): 12 private badges with progress or earned date; level card; how XP works.
- Money (`lib/money.ts`): add, change and remove expenses, balance from the split, settle-ups, month view, CSV download, upcoming expenses in Today's "Coming up".
- Care time timer: start and stop on Today, private weekly total, each session in the effort log, print view and CSV.
- Head-to-head (`lib/h2h.ts`): points, who leads, season record, side-by-side stats, weekly awards and demerits. Hidden until both parents have their own accounts and switch it on.
- Family > Game settings: friendly competition, demerits, late window, split, weekly goal.

### How to check it

1. Run "Apply database migrations" on the `milestone-2.5` branch (GitHub > Actions).
2. Open the branch preview. Today: hero card, family goal ring, "+10 XP, +5 on time" on items, care time card.
3. Mark something done: "Marked done · +15 XP". The XP bar and goal ring move.
4. Scores: Same team numbers; Head-to-head explains it's off and that the other parent needs an account.
5. Awards: badges with progress, for example "1 of 10".
6. Money: add a $45 expense paid by you; the card says the other parent owes you half. Record a settle-up; it says "All square".
7. Family: game settings save; changing the split only affects new expenses.

### Next

- Owner tries the preview, then milestone 3 (share link, plus inviting the other parent).

### Decisions

| Decision | Why |
| --- | --- |
| CLAUDE.md product rules updated to match the new PR-3 and PR-6 | The old wording banned all scores and side-by-side totals, which would block head-to-head. |
| Head-to-head waits for a real second account | Owner's answer, 2026-12-11. A placeholder can't opt in or record anything, so the database refuses switching it on for one. |
| Level names: Just starting, Finding the rhythm, Showing up, Getting it done, In the groove, Dependable, Steady hands, Rock solid, Anchor, Keystone, then Keystone 2, 3 and so on | Proposed to the owner; the spec named only 7 and 8. |
| The on-time bonus applies to every planned item; demerits only to pick-ups, drop-offs, appointments, school events and activities | XP-1 says "+5 on time" for planned items; DEM-2 limits lateness to timed categories. |
| Lateness goes by when "Mark done" was tapped; no disputes in 2.5 | Proposed to the owner. Demerits can be switched off. The demerit line says "marked done 18 min after", which is what is known. |
| Each expense keeps the split from when it was logged | EXP-3: a split change applies from that date forward. |
| Expenses dated in the future show as upcoming and count toward the balance from their date | Lets "Hockey sign-up fee due" sit in Coming up without changing today's balance. |
| Expenses CSV "Note" column says "edited" when an expense was changed | Expenses have one description field, used for "What". |
| Badge earned dates are stored when Copaire first sees the badge reached (on Today or Awards) | Server time, stored once (AWD-4). Badges reached before 2.5 get the date of the first visit. |
| Care time earns no XP and doesn't count toward the family goal | Keeps the timer from being gamed; proposed to the owner. |
| Care sessions are readable by the family as log entries; totals show only to their parent and in head-to-head | Matches the earlier decision that each session is a factual log entry. |
| Head-to-head season counts full weeks after both parents last switched it on | H2H-5. Switching off and on starts a new season; no history table needed. |
| Today's family garden is replaced by the goal ring | Matches the mockup; the garden component stays in the code. |

## Milestone 2: Calendar, log and recap

Status: done. Merged into `main` as pull request 3 on 2026-12-10 (with the design refresh), and its migration is applied.

### Done

- Database migration `supabase/migrations/20261210000000_milestone2_calendar.sql`. Additive only, so the live milestone 1 app keeps working once it is applied.
  - Repeating items: a "series" is an item with a weekly rule (`FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=...`). Occurrences are worked out when a screen is drawn; a row is stored only when one is done, skipped, removed or changed.
  - `item.status`: planned, skipped or removed. `item.series_id` and `item.occurrence_date` for stored occurrences.
  - Security: an occurrence can only point at a series in its own family (tested).
  - A log entry is only marked "edited" when someone changes what, for whom, or the note.
- Calendar (`/calendar`): week view by default and a month view, add items on any day, items show planned, done (who and when) or skipped.
- Items (`/items/[key]`): mark done, skip, mark as planned again, change, remove. Repeating items ask "This one" or "This and future ones" when changed or removed. Done entries always stay in the log.
- Add item: "Just once" or "Every week" on chosen days, with an optional last date.
- Effort log (`/log`): newest first, grouped by day; filters for who, child, what, and dates (this week, last week, this month, last month, or picked dates). Your own entries can be edited or removed; the time never changes and edits show "edited". Download CSV, or open a print view to save as PDF.
- Weekly recap (`/recap`): your week's total, by category, highlights, a streak of weeks with something done, milestones at 10, 50, 100, 250 and 500, a Family week tab (plain list, no totals), and "Share recap" (print or save view).
- Family (`/family`): rename children, add a child, rename yourself, add or rename the other parent's placeholder. Sign out moved here as well as Today.
- Bottom navigation on every signed-in screen: Today, Calendar, Log, Recap, Family.
- Today now includes repeating items and shows skipped ones.
- Tests: weekly rules, occurrence expansion (including daylight saving), log filters and CSV, streaks, milestones and recap wording, plus database tests for the new rules. 76 tests pass.
- Playwright browser tests for the main flows on a 380px screen (`e2e/`). They run in GitHub Actions against a throwaway local Supabase ("Browser tests" job). They could not run in the build workspace because it cannot download the Supabase containers, so their first real run is on GitHub.

### How to check it

1. Open the preview link for the branch on a phone.
2. Calendar > Add item: a pick-up, "Every week", tick two days, save. It shows on those days in the week view, with a repeat mark.
3. Today: tap "Mark done". Calendar shows "Done by you".
4. Open next week's one: "Skip this one", then "Edit" > "This and future ones" > change the time. Later weeks move; this one stays skipped.
5. Log > "Last month" > "Print or save PDF": a one-page list in three taps.
6. Recap: your total, highlights and streak; "Family week" lists everyone's items with no totals.

### Next

- Owner: say go to push, open the pull request, and run "Apply database migrations" for this branch (the preview uses the live database, so the preview needs the migration).
- After milestone 2 is accepted: personal goals and the care time timer (add to SPEC.md first), then milestone 3.

### Decisions

| Decision | Why |
| --- | --- |
| Family week tab is on by default | Owner chose it on 2026-12-10. It is a plain list of facts already in the log. Answers the spec's open question. |
| Weeks start on Monday | Matches a school week. Used by the calendar, the recap and the streak. |
| Share recap is a print view, not an image | No new library needed; it can be saved as a PDF or screenshotted. |
| Repeating items are worked out from a rule, and stored only when something happens to one | No background job to create future rows, and "this and future" is a simple split of the series. |
| Changing "this and future ones" ends the old series the day before and starts a new one | Past occurrences, and anything done or skipped, stay exactly as they were. |
| Removing an item never removes log entries | The record stays factual; the entry just loses its link to the plan. |
| A done item can't be skipped, and a done one-off can't start repeating | Avoids a record that contradicts the plan. Remove the log entry first, or add a new repeating item. |
| The log shows your own entries first; "Everyone" is one tap away | Makes "what I did last month" three taps (Log, Last month, Print), as the spec asks. |
| The streak counts the current week once something is done, and never drops mid-week | No guilt: it only resets quietly after a whole week with nothing done. |
| CSV cells that start with = + - or @ get a leading apostrophe | Stops spreadsheet apps running a note as a formula. |
| The recap and log count only facts: no percentages or side-by-side totals | Product rule: never rank parents. A test checks the recap wording. |

### New dependencies

- `@playwright/test` (dev only): browser tests for the main flows, as CLAUDE.md asks from milestone 2.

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
- Renaming children and adding the other parent after setup: done in milestone 2 (`/family`).
