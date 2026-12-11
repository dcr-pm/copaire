# Co-parenting app: version 1 spec

Working title: none yet. Use `coparent-app` as the repo and package name until a name is chosen.

## What it is

A small web app for parents who share the care of their children, living together or apart. It shows who is responsible for what today, lets a parent mark things done with one tap, and turns those taps into a plain record of effort with a weekly recap.

## Who it is for

Parents who mostly get along but drop handoffs, and any parent who wants a record of what they do for their kids. It must be useful to one parent alone. The second parent is optional.

## The problem

1. Handoffs and responsibilities get missed or disputed because the plan lives in two heads.
2. Parenting effort is invisible. Without a record it is easy to forget or dismiss.
3. Existing co-parenting apps feel like legal tools. Existing "mental load" apps need lots of manual logging and both partners.

## Principles

These decide every design question. If a feature conflicts with one, the principle wins.

1. **The record is factual.** Each entry says who did what, for which child, and when. Entries are timestamped by the server. No self-awarded points on the record.
2. **The log fills itself.** Marking a planned item done is one tap. Recurring items mean most of the week is already on the calendar. Typing is the exception.
3. **Fun sits around the record, not in it.** (PR-6) Streaks, milestones, XP, levels, badges, Pip and the garden are for the person doing the work. Points, awards and demerits are worked out from the record and never stored on log entries.
4. **Same team by default.** (PR-3) Side-by-side scores, winners, weekly awards and demerits appear only in the head-to-head view, and only while both parents have friendly competition switched on; either parent can switch it off at any time. The effort log, Today, the weekly recap and Family week never rank or compare parents. Showing who did each item is allowed, because it is a fact. (Changed by the owner on 2026-12-10.)
5. **Useful alone.** Nothing in version 1 requires the second parent to sign up.
6. **Warm, plain language.** No legal or courtroom tone. Never call the record "court-ready" or "evidence".
7. **Collect as little as possible.** Children are a first name or nickname only. No birthdates, photos, addresses or school names. Children do not have accounts.

## Version 1 scope

Four screens plus sign-in. Mobile first. Works as an installable web app.

### Sign-in and setup

- Sign in by email magic link. No passwords.
- First run: create a family, add your display name, add one or more children by first name or nickname.
- Optional: add the other parent's display name as a placeholder so items can be assigned to them. This does not invite them or create an account.

Done when: a new user can go from the landing page to an empty Today screen in under two minutes.

### 1. Today

- Shows today's items in time order: what, which child, what time, who is responsible.
- Each item has one large "Done" button. Tapping it records the completion and shows a small, pleasant confirmation.
- A "Did something else" button opens quick-add: pick a preset (see categories), pick the child, save. Two or three taps, no typing required. An optional note field is available.
- Shows the next three upcoming items after today.
- Undo is available for 10 seconds after marking done.

Done when: marking a planned item done takes one tap, and logging an unplanned thing takes at most three.

### 2. Calendar

- Week view by default, with a simple month view.
- Add an item: category, child or children, date and time, who is responsible (me, the other parent, or unassigned), optional note.
- Items can repeat weekly on chosen days. Editing a repeating item offers "this one" or "this and future ones".
- Items show their state: planned, done (with who and when), or skipped.

Done when: a parent can set up a normal school week of recurring pickups, drop-offs and activities in under ten minutes.

### 3. Effort log

- A chronological list of everything marked done: what, child, who did it, when it was scheduled, when it was marked done.
- Filter by person, child, category and date range.
- Entries can be edited or removed by the person who made them. Edits keep the original completion time and show "edited".
- Export the filtered list as CSV, and as a clean print view that can be saved as PDF from the browser.

Done when: a parent can produce a one-page list of what they did last month in three taps.

### 4. Weekly recap

- For the signed-in parent: total things handled this week, a breakdown by category, and a short list of highlights.
- A streak: consecutive weeks with at least one completed item. Missing a week resets it quietly, with no guilt wording.
- Milestones at 10, 50, 100, 250 and 500 completed items.
- A "Family week" tab: every completed item for the week with who did it, as a plain list. No totals compared side by side, no ranking.
- A share button that produces an image or print view of the personal recap.

Done when: the recap reads as encouraging to the person who did the work and contains nothing that names a winner or loser.

### Categories

Presets for items and quick-add: pick-up, drop-off, meal, bedtime, homework, appointment, school event, activity or sport, sick day care, shopping for the child, other.

## Data model

Plain description. Use the names below unless there is a good reason not to.

- **family**: id, created_at.
- **member**: id, family_id, user_id (null for a placeholder), display_name, role (parent).
- **child**: id, family_id, name.
- **item**: id, family_id, category, title, child_ids, starts_at, responsible_member_id (nullable), note, recurrence rule (nullable), created_by, created_at.
- **completion**: id, family_id, item_id (null for quick-add), category, child_ids, done_by_member_id, done_at (server time), scheduled_for (nullable), note, edited_at (nullable).
- **share_link** (milestone 3): id, family_id, item_id, token hash, expires_at, response (confirmed, cannot, swap requested), responded_at.

Every table is protected so that only members of the family can read or write its rows.

## Milestone 2.5: game layer and expenses

The owner approved this design on 2026-12-10: same team by default, an opt-in head-to-head layer, and expense logging. The clickable mockup is the visual reference: [Copaire game layer redesign](https://claude.ai/artifact/7zNJubQXgmNW47zzYRRqgu). Build it on its own branch and stop for the owner to try it before milestone 3.

Rules that hold for all of it: XP, points, awards and demerits are worked out from completions and never stored on log entries or shown in the effort log, CSV, print view, recap or Family week. Head-to-head appears only while both parents have friendly competition switched on. Copaire records expenses; it never moves money, and there are no receipt photos.

### Navigation

| ID | Requirement |
| --- | --- |
| NAV-2 | The bottom bar becomes Today, Scores, Money, Awards, Family, replacing NAV-1 (Today, Calendar, Log, Recap, Family). Calendar and Log move to two icon buttons in the Today header. The weekly recap opens from Scores, Same team. |

### XP and levels

| ID | Requirement |
| --- | --- |
| XP-1 | Each parent earns XP: +10 for marking a planned item done, +5 more when it is on time (see DEM-2), +5 for a quick-added unplanned thing, +25 when a week keeps the streak going. |
| XP-2 | XP is worked out from the completions table when a screen is drawn. It is never stored on a log entry and never shown in the effort log, CSV or print view. Undo and removing an entry take its XP away. |
| XP-3 | Level thresholds in XP: 1 = 0, 2 = 50, 3 = 150, 4 = 300, 5 = 500, 6 = 750, 7 = 1,000, 8 = 1,500, 9 = 2,000, 10 = 2,750, then every 1,000 more. Each level has a short name; the mockup uses "Steady hands" (7) and "Rock solid" (8). |
| XP-4 | Today shows a hero card with Pip, the level and name, an XP bar with XP to the next level, and the streak in weeks. Each planned item shows what it earns. Marking done shows "Marked done · +15 XP" with the 10-second undo. |
| XP-5 | A parent's own XP and level are private to them unless head-to-head is on (H2H-1). |

### Same team (default)

| ID | Requirement |
| --- | --- |
| TEAM-1 | The family has a weekly goal, 40 things by default, editable in Family. Everything anyone marks done or quick-adds counts toward it. |
| TEAM-2 | Today shows the family goal as a ring with "N of 40 things done together". |
| TEAM-3 | Scores opens on Same team: the goal ring, this week by category, the family streak in weeks, and how many of the last 8 weekly goals were hit. No per-parent split appears here. |

### Head-to-head (opt-in)

| ID | Requirement |
| --- | --- |
| H2H-1 | Each parent has a "Friendly competition" switch, off by default, in Scores and in Family. Head-to-head shows only while both parents have it on. Either parent switching it off hides it for both straight away. |
| H2H-2 | While it is not on for both, the Head-to-head tab shows who has it on and a "Turn on for me" button. Nothing is compared. |
| H2H-3 | Head-to-head shows, for the current week (Monday start): each parent's points, who leads or a tie, and the season record of weeks won, lost and tied. Points = XP earned that week minus demerits. |
| H2H-4 | Side-by-side stats: points, things done, care time (only when both use the care timer), and on time as "X of Y". Each stat has a split bar in each parent's colour (you teal, the other parent orange). |
| H2H-5 | Weeks when head-to-head was not on for both are left out of the season record. |
| H2H-6 | Words stay warm and factual: "You lead", "Sam leads", "Tied". No mocking or guilt wording. The recap wording test still covers the weekly recap; head-to-head has its own allowed-words list. |

### Weekly awards and personal badges

| ID | Requirement |
| --- | --- |
| AWD-1 | Weekly awards appear only in head-to-head, worked out for the current week: Most care time, On-time ace (best on-time rate, at least 5 items), Bedtime boss (most bedtimes), Weekend warrior (most things on Saturday and Sunday). A tie gives the award to both parents. |
| AWD-2 | Personal badges are always on and private: First 10, 50 club, Century (100), Quarter mark (250), 9-week streak, Half-year streak (26 weeks), Early bird (10 on-time drop-offs), Bedtime boss (20 bedtimes), Weekend warrior (9 things in one weekend), Receipt keeper (10 expenses logged), Sick day hero (one sick day care logged), Planner (10 events added to the calendar). |
| AWD-3 | The Awards screen shows the level card, the badge grid with earned dates or progress (for example "87 of 100"), and how XP works. These badges include the recap milestones. |
| AWD-4 | The date each badge was earned is stored once, so a badge is never earned twice or lost later. |

### Demerits for running late

| ID | Requirement |
| --- | --- |
| DEM-1 | Demerits exist only in head-to-head and have their own switch in Family ("Demerits for running late", on by default once head-to-head is on). |
| DEM-2 | A pick-up, drop-off, appointment, school event or activity counts as late when it is marked done more than the late window after its start time. The window is 5, 10 or 15 minutes, 10 by default, set in Family. Marked done within the window counts as on time for XP-1. |
| DEM-3 | Each late item costs the parent who marked it done 5 points that week. It is listed as "Late pick-up · Sam" with "Tue · arrived 18 min after 3:30 pm". |
| DEM-4 | Demerits never appear in the effort log, CSV, print view, weekly recap or Family week. Switching demerits off removes them from points straight away. |

### Money: expense logging

| ID | Requirement |
| --- | --- |
| EXP-1 | A parent can log an expense: amount, what it was for (Activity, School, Clothing, Food, Care, Other), child (one, several or both), who paid (you or the other parent), date (today by default) and an optional short description. Quick-amount chips ($20, $45, $80, $120) sit beside a typed amount. |
| EXP-2 | The Money screen shows a balance card: "Sam owes you $33.50", "You owe Sam …" or "All square", worked out from the family's split, plus "You paid … · Sam paid …" for the month. |
| EXP-3 | The split is set in Family: 50/50 (default), 60/40 or 40/60. Changing it recalculates the balance from that date forward only. |
| EXP-4 | "Record a settle-up" stores a settle-up entry with the amount and date, and the balance starts again from zero. Copaire records who paid and never moves money. |
| EXP-5 | The month's expenses are listed newest first, each with the payer's initials in their colour, description, date, child, category, payer and amount, and a month total. |
| EXP-6 | Only the person who logged an expense can edit or remove it; edits show "edited". Amounts are stored in cents in the family's currency (CAD by default). |
| EXP-7 | Expenses download as CSV with columns Date, What, Category, Children, Paid by, Amount, Note, using the same formula guard as the effort log CSV. No receipt photos. |
| EXP-8 | An upcoming expense can appear in Today's "Coming up" list, for example "Hockey sign-up fee due · Leo · $85 · you". |

### Care time timer

| ID | Requirement |
| --- | --- |
| CARE-1 | An optional timer a parent starts and stops for time spent with the children. Each session is a factual log entry with start, end and child. |
| CARE-2 | Care time totals are private to each parent, except in head-to-head (H2H-4), where they show only when both parents use the timer. |

### Family: game settings

| ID | Requirement |
| --- | --- |
| FAM-3 | Family gets a Game settings group: Friendly competition (with the other parent's state shown, for example "Sam: on"), Demerits for running late, Counts as late after (5, 10 or 15 min), Split shared expenses, and the weekly family goal. |
| FAM-4 | The screen states that the effort log stays a plain record and that points, awards and demerits live only in the game layer. |

### New and changed data

| Table | What it holds |
| --- | --- |
| member (changed) | Adds competition_opt_in (yes or no) and the colour used in head-to-head. |
| family (changed) | Adds weekly_goal, late_window_minutes, demerits_on, expense_split and currency. |
| expense | Family, amount in cents, category, children, paid_by_member, spent_on date, description, created_by, created_at, edited_at. |
| settlement | Family, amount in cents, from_member, to_member, settled_on, created_by. |
| badge_award | Family, member, badge key, earned_at. |
| care_session | Family, member, children, started_at, ended_at (server times). |

XP, levels, points, weekly awards and demerits are worked out from completions and items, so they need no tables. Every new table gets row-level security and a cross-family test.

### Open questions for milestone 2.5

- Answered 2026-12-11: head-to-head waits for a real second account. It is built and tested in 2.5 but stays hidden while the other parent is a placeholder, because a placeholder cannot opt in or record anything. Milestone 3 adds a way to invite the other parent to join.
- DEM-2 measures lateness by when "Mark done" was tapped. Is that close enough, or should a parent be able to dispute a demerit?
- Level names for levels 1 to 6 and 9 and up.
- Which currency to default to, if not CAD.

## Milestones

Stop at the end of each milestone so the owner can try it before the next one starts.

- **1. Foundation and Today.** Project scaffold, sign-in, setup flow, items for today, one-tap done, quick-add. Deployed to a preview URL.
- **2. Calendar, log and recap.** Recurring items, week and month views, effort log with filters and export, weekly recap with streak and milestones.
- **2.5. Game layer and expenses.** XP and levels, same team weekly goal, opt-in head-to-head with weekly awards and demerits, personal badges, expense logging with a balance and settle-ups, and the care time timer. See "Milestone 2.5" above.
- **3. A link for the other parent.** Share an item by link. The other parent opens it with no account and taps Confirm, Can't, or Ask to swap. The response is recorded with a timestamp and shown on the item. Also: invite the other parent to join the family with their own account, turning the placeholder into a real parent (needed before head-to-head can be switched on).
- **4. Polish.** Installable web app, empty states, loading and error states, accessibility pass, basic usage counts that contain no personal content.

## Out of scope for version 1

(PR-10) Do not build these, even if they look quick: children's accounts or rewards, payments or moving money between parents, receipt photos, chat, push or SMS notifications, other languages, app store packaging, AI features, document storage, location tracking. Expense logging moved into scope with milestone 2.5; it records who paid and never moves money.

## How version 1 will be judged

1. Weeks 1 to 2: the owner uses it daily for his own family.
2. Weeks 3 to 4: five other parents use it.
3. Keep going if at least three of the five are still marking things done after two weeks. Otherwise stop or change direction.

## Open questions

- Product name.
- Whether the Family week tab should be on by default or opt-in.
- Whether placeholder parents should later be convertible to real accounts by invite.
