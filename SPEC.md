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
3. **Fun sits around the record, not in it.** Streaks, milestones and a friendly weekly recap are for the person doing the work.
4. **Never rank one parent against the other.** No winners, leaderboards, scores or percentages of blame. Showing who did each item is fine, because that is a fact.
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

## Milestones

Stop at the end of each milestone so the owner can try it before the next one starts.

1. **Foundation and Today.** Project scaffold, sign-in, setup flow, items for today, one-tap done, quick-add. Deployed to a preview URL.
2. **Calendar, log and recap.** Recurring items, week and month views, effort log with filters and export, weekly recap with streak and milestones.
3. **A link for the other parent.** Share an item by link. The other parent opens it with no account and taps Confirm, Can't, or Ask to swap. The response is recorded with a timestamp and shown on the item.
4. **Polish.** Installable web app, empty states, loading and error states, accessibility pass, basic usage counts that contain no personal content.

## Out of scope for version 1

Do not build these, even if they look quick: rewards or accounts for children, payments or subscriptions, expense tracking, chat or messaging, push or SMS notifications, French or other languages, Play Store packaging, AI features, document storage, location tracking.

## How version 1 will be judged

1. Weeks 1 to 2: the owner uses it daily for his own family.
2. Weeks 3 to 4: five other parents use it.
3. Keep going if at least three of the five are still marking things done after two weeks. Otherwise stop or change direction.

## Open questions

- Product name.
- Whether the Family week tab should be on by default or opt-in.
- Whether placeholder parents should later be convertible to real accounts by invite.
