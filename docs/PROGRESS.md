# Progress

## Reshaped around "who did what" (from the marketing test)

Status: built on branch `claude/reshape-who-did-what`, on top of the rewards branch (PR #10). Pull request open, not merged. It adds a second migration (`supabase/migrations/20261215000000_plans.sql`). Neither migration is applied to the live database; merging applies both, so merging needs the owner's yes.

Direction from the owner, after a simulated test panel: answer "who did what" in two seconds, let the other parent see a plan without signing up, and show up at the busy moments of the year.

### Done

- Quick answer at the top of Today. Type a word or a question ("did anyone pack the inhaler?") and see who logged it and when, best match and newest first. It is a plain word search over the last 90 days of item names, notes, kinds of care and children's names. No AI.
- Plans (Calendar > Plans): ready-made planners.
  - Holiday split: start, end, optional handover day, and who has the children first.
  - Back to school: buy supplies, label uniform, pack the bag, and the first day's drop-off and pick-up.
  - Summer handoffs: handoffs every week or two, alternating between the parents.
  - Care schedule: week on, week off; 2-2-3 days; or every other weekend.
  - Each plan adds ordinary items that can be changed or deleted like any other. Deleting a plan removes its items; anything already marked done stays in the log.
- Plan links: send one plan to the other parent.
  - They open it with no account and answer "Looks good" or "Ask for a change" with a note. The answer shows on the plan.
  - The link opens that one plan only, stores only a hash, stops working after 30 days, and can be switched off.
  - If the sender ticks the box, the link can also be used once to join the family as a parent, taking over the other parent's name if it was added under Family. This replaces the note on Family that said there was no way to invite them.
- Calendar files: each plan downloads as an .ics file for Google Calendar, Apple Calendar and others, from the plan page and from the shared link.
- Today puts the quick answer, today's items and a "Plan a busy stretch" card first. The garden, badges, circle streak and "Just for you" move to the bottom.
- The tour and the About page are retold around the quick answer, plans and plan links. The last tour step is now "On your own, or together".
- Tests:
  - `lib/quick-answer.test.ts`: 5 tests.
  - `lib/planners.test.ts`: 6 tests.
  - `lib/ics.test.ts`: 4 tests.
  - `tests/db/plans.test.ts`: 5 database tests. Another family sees and writes nothing. The link shows one plan with first names only. Parents can't rewrite answers or expiry. A switched-off link stops. Joining works once.
  - A browser test: search, make a holiday plan, send it, and the other parent asks for a change without an account.

### Thank-yous between parents

- When a parent claims a treat from their jar, the other parent sees a card on Today: "Sam earned a lie-in", with "Say thanks" and "Make it a gift".
- A gift is a short promise in the parent's own words, such as "I'll take the morning so you can sleep in" (up to 120 characters).
- The parent who earned it sees the thanks or gift on Today and next to the claim in Rewards.
- One parent at a time: no totals, no costs shown to the other parent, nothing side by side.
- New migration `20261216000000_thanks.sql` (not applied yet). Tests prove a parent from another family cannot read or send thanks, and nobody can thank themselves.

### Answered by the owner

- Calendar: one-off "Add to calendar" files only. No subscribe link for now.
- Thank-yous: built as above.
- "Care schedule" stays.

### Still to confirm

- Joining from a plan link gives full parent access (off by default, works once).

### Decisions

- Joining from a plan link gives full parent access, so it is off by default, works once, and the screen says to send it only to the other parent. Waiting for the owner to confirm.
- Quick answer looks back 90 days to stay quick; older entries are in the Log.
- Item names can include things like "inhaler". The app still asks for no health details; it only searches what parents typed.

## Rewards, more game feel, and an in-app guide

Status: built on branch `claude/rewards-and-tour`, pull request open, not merged. Its migration (`supabase/migrations/20261214000000_rewards.sql`) is NOT applied to the live database. Merging the pull request applies it, so merging needs the owner's yes.

### Done

- Rewards screen (`/rewards`, linked from "Just for you" on Today, from Recap and from Family). Each parent has a flower jar: one flower for every entry they log. They spend flowers on treats of their own choosing.
- Three tiers: small treats (10 flowers), bigger treats (30), big days (75). Plus one top prize, "Anything you like" (250). Nobody sets the top prize in advance. The parent who reaches it types what they want when they claim it.
- Starter ideas, added once for each parent: a foot massage, a lie-in, a coffee out on my own; breakfast in bed, a day off laundry, a drink with friends, a day at the garage; a spa day, a golf day. Every reward can be edited, moved to another tier or removed, and new ones can be added (up to 30).
- Claiming a reward opens a celebration. Past claims are listed, and a claim made by mistake can be undone, which puts the flowers back.
- More game feel, building on the current look:
  - Numbers count up.
  - Progress bars have a soft shimmer.
  - Cards rise in and lift when tapped.
  - Anything ready to claim pulses gently.
  - Claims burst with confetti.
  - All of it switches off when the phone asks for reduced motion.
- First-run tour on Today: a welcome, then one step per tab in the bottom bar (Today, Calendar, Log, Recap, Circle, Family), each saying what the tab is for and what you can do there, then a last step on rewards.
  - People can skip it, go back, or press Escape.
  - It can be replayed from Family or from the About page.
- "What Copaire is about" page (`/about`): why the app exists, how it works, every tab, the fun parts, and the app's promises.
  - It's open to everyone, signed in or not.
  - It's linked from the welcome page, Family and the tour.
- Tests:
  - `tests/db/rewards.test.ts`: 5 database tests. Another parent and another family can't see or add rewards. The price is set by the server. A claim is refused when the jar is short. Starter ideas are added only once.
  - `lib/rewards.test.ts`: 5 logic tests.
  - A browser test: a new parent takes the whole tour, replays it, logs ten entries, adds and claims a reward, and undoes the claim.

### Decisions

- Rewards are private to each parent. The other parent never sees another parent's jar, rewards or claims, so nothing can be compared. The jar counts only your own entries; nothing is added to log entries themselves.
- The starter ideas are one mixed list for every parent, not split into "dad" and "mum" lists. Each parent edits their own copy. The owner may prefer split defaults; easy to change.
- Prices are fixed in the database (10, 30, 75, 250), and the database checks the jar before accepting a claim. The device can't change a price.
- Undoing a claim is allowed, for mistakes.
- Tour progress is remembered on the device, so a new phone shows the tour once more.
- The SPEC's out-of-scope list has "rewards or accounts for children". These rewards are for parents, so they don't conflict, but the SPEC should mention them if the owner keeps them.
- Rewards and claims are not in the log export yet. They should join the export and delete work.

## Family Circle, first version

Status: merged and live. Its migration was applied by the migration workflow when the pull request merged.

Plan: the "Copaire family circle plan" doc. Scope for this version: invites, a private feed, three small games on top of the garden, and a family streak. No billing.

### Done

- Invites (parents only): Circle > Invite. Give a name and who they are (grandparent, sitter, older child, someone else) and get a link to send. A link works once, lasts 7 days, and only its hash is stored. Parents see open invites (and can cancel them) and who is in the circle (and can remove them). Up to 10 people besides the parents.
- Joining: the link opens a page that explains Copaire, then "Sign in to join". After sign-in (email, or guest while that is on) they land back on the invite, confirm their name and join. An account already in a family can't join another one yet.
- Circle members see only the circle. They are kept in their own table, not as parents, so every existing rule for the log, calendar, children and settings still admits parents only. They have no bottom bar; they see the circle screen, can sign out or leave (which removes their posts).
- Family feed: short notes and drawings, newest first, no algorithm. Authors delete their own posts; parents can delete any post.
- Garden boost: everyone can water the shared garden once a day. A water adds a flower on days the parents logged care. The garden level on Today includes these.
- Weekly family challenge: a parent sets one small goal for the week (for example "Screen-free dinner, 3 days"). Anyone checks in once a day. Progress counts days with a check-in, by anyone, so it is a team score. Today's check-ins show as names, never as counts per person.
- Today's drawing: a new idea each day ("Draw a rocket going to space"). A simple drawing board with 7 colours, 3 pen sizes, undo and clear. Drawings are saved as pen strokes, not image files.
- Family streak: days in a row that anyone posted, watered, checked in or logged care. Shown on the circle screen and on Today. A missed day resets it quietly.
- New Circle tab in the bottom bar for parents. Today has a small circle card with the streak.
- Tests: `tests/db/circle.test.ts` (11 database tests: circle members can't read the log, items, children or settings; another family sees and writes nothing; invites work once; authors and times are set by the server), `lib/circle.test.ts` (14 logic tests), and a browser test where a parent invites a grandparent who joins, waters, checks in and draws.

### Decisions

- Text and drawings only, no photo uploads. The project rules say not to store photos of children, and photos also need storage and moderation. Photos can come later if the owner wants them, with a privacy check first.
- "Older child" members get the same circle access as a grandparent, and nothing else. No age or birthdate is asked. The SPEC's out-of-scope list includes "accounts for children" and "chat or messaging". The owner asked for both kinds of thing in this version, so they are built narrowly. The SPEC should be updated if the owner keeps them.
- Tagging a post to a day's log is left for later, because circle members must not see the log.
- One family per account for now, for circle members as for parents. A grandparent with two families would need two sign-ins until this changes.
- Guest sign-in is unchanged. Turning it off still needs the owner's yes.
- Export of circle posts and per-family deletion of circle data come with the data export and delete work. Leaving or being removed already deletes a person's posts.

## Migration history matched to the live database

The live database already had PR #4's migration (`20261211000000_milestone2_5_game_and_money.sql`), applied by hand on 11 December, although PR #4 was never merged. Supabase refused new migrations until main listed it too. Owner's choice: copy the file into main exactly as it is. This changes nothing in the live database. Its tables (expenses, settlements, badge awards, care sessions) exist in the database, but the app doesn't use them, and expenses remain out of scope.


## Edit and delete entries (bug fix from live testing)

Status: merged into main (#6). Its migration was applied to the live database on 12 December, after #8 matched the migration history.

The edit and delete screens existed, but they were hard to find: entries on Today had no Edit link, items on Today opened only from a small title link, and a done item said to go to the log to undo it.

### Done

- Today: each item card opens its details with a visible "Edit or delete" line. "Coming up" rows show an arrow. Every entry under "Also done today" has an Edit link.
- Item details: "Delete item" (was "Remove from calendar"). For a repeating item it asks "This one only" or "This and following ones". A done item links straight to its log entry ("Change or delete the entry").
- Changing a repeating item uses the same two choices.
- The entry screen returns to wherever you came from (Today, the item, or the log) and says "Delete entry".
- Either parent can change or delete any entry (owner's decision). Migration `supabase/migrations/20261212000000_shared_log_edits.sql`:
  - The log's update and delete rules now allow any member of the family, still no one outside it.
  - New column `completion.edited_by_member_id`, set only by the database when an entry is changed. The log shows "edited by Sam" when the other parent changed your entry.
  - Who did it and when still can't be changed by anyone.
- Database tests (`tests/db/shared-log.test.ts`) and a browser test for these paths.

### Decisions

- Both parents can change or delete any entry, as the owner decided. To keep the log factual, "who did it" and "when" stay locked, and an edit by the other parent is shown with their name.
- Undo (the 30 seconds after marking done) stays for the parent who just did it.
- Deleting a done item keeps its entry in the log, as before; the entry can be deleted separately if it didn't happen.

## Stronger game layer and a clear purpose (feedback from live testing)

Status: built on branch `claude/game-layer`, pull request open. No database change.

Feedback: the app wasn't gamified enough and didn't say what it is for.

### Done

- Purpose, said plainly:
  - Welcome: "Share the care. See it add up.", the three steps, and "What makes it fun".
  - Setup: says what Copaire will hold.
  - Today: shows "How Copaire works" until the family has 5 things done.
  - Recap: a one-line purpose under the title.
- Family garden levels (shared): every thing done by anyone is a flower. Nine levels, from "Bare soil" to "Botanical garden", with a progress bar. It only goes up and is never split by parent.
- Personal badges (private): 16 badges, for example First flower, Early bird, Night shift, Full house, Above and beyond, All-rounder, Every day, Steady month, and the 10 to 500 milestones. The recap shelf shows earned badges and, for the rest, how close you are. Today celebrates a badge earned today.
- Weekly goal (private): do something on a few days this week. It sets itself at one more day than last week, from 3 to 7. Shown as a ring on Today and the recap.
- Celebrations: "Day complete" with falling petals when everything planned today is done. Toasts say "A flower grew." Motion is switched off when the phone asks for less.
- Family week tab: the family's flowers this week, as one shared number.
- Logic is in `lib/game.ts`, with tests in `lib/game.test.ts`. The browser test checks the first badge, the garden level and Day complete.

### Decisions

- Kept "same team plus personal goals". Nothing compares parents. The garden is one shared number, and badges and the goal come only from your own entries, seen only by you.
- No database change. Everything is worked out from entries that already exist, so nothing has to be applied before testing.
- The goal sets itself instead of being chosen. Saving a chosen goal would need a database change; it can come later if testers ask.

## Install on a phone (progressive web app)

Status: merged into main (#5).

### Done

- Review fixes: the full date shows on Today at phone width; heading styles moved into Tailwind's base layer so `font-bold` on a heading works again; the Undo button uses a colour token (`--on-sun`).
- App manifest (`app/manifest.ts`): name, Pip icons (normal and maskable), colours, opens at `/today`, full screen.
- Icons in `public/icons`, drawn by `scripts/make-icons.mjs`.
- iPhone tags: home-screen title, `apple-touch-icon`, full-screen tags, and `viewport-fit=cover` so the bottom bar clears the home indicator.
- Service worker (`public/sw.js`): shows a friendly offline page (`public/offline.html`) when there is no connection. It stores no family data; every screen still loads from the server. Registered in production only.
- The proxy lets the manifest, service worker and offline page through without sign-in.
- Sign in with a code: after the email is sent, you can type the code from the email instead of opening the link. This is for iPhone, where an app opened from the home screen keeps its own sign-in, separate from Safari, so the link signs in Safari rather than the app.

### Known limits

- The code only works if the sign-in email contains it. Supabase's built-in sender uses a fixed email; editing it to show the code (`{{ .Token }}`) needs the custom email sender that is already planned before the five test parents. Until then, on iPhone, use Copaire in Safari or sign in before adding it to the home screen, and check whether the app keeps you signed in.
- Android: Chrome and the installed app share sign-in, so the email link works.

## Milestone 2: Calendar, log and recap

Status: built on branch `claude/project-thread-p9isg7` (on top of the design refresh), checks pass locally, not pushed yet. Waiting for the owner's go-ahead to push, open a pull request, and apply the new database migration.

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
