import { expect, test, type Page } from "@playwright/test";

// Next.js keeps recently visited screens in the page, hidden, so text and label
// lookups below only match what is visible.

/**
 * Milestone 2 main flows, as one parent on a phone-sized screen:
 * set up, add a repeating item, mark it done, skip one, change future ones,
 * edit the log, export it, and read the recap, with the garden, badges and goal.
 * Then change and delete entries and items.
 */

async function signUp(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Try it without email" }).click();
  await page.waitForURL("**/setup");
  await page.getByLabel("Your name").filter({ visible: true }).fill("Ana");
  await page.getByLabel("Child 1").filter({ visible: true }).fill("Mia");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.waitForURL("**/today");
  // The first-run tour opens on a new device. Most tests skip it; one walks through it.
  await page.getByRole("button", { name: "Skip the tour" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Copaire" })).toHaveCount(0);
}

test("set up, plan a repeating item, and keep a record", async ({ page }) => {
  await signUp(page);
  const nav = page.getByRole("navigation", { name: "Main" });

  // Add a weekly pick-up from the calendar, starting today.
  await nav.getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();
  await page.getByRole("link", { name: "Add item" }).first().click();
  await page.getByText("Pick-up", { exact: true }).filter({ visible: true }).click();
  await page.getByLabel("Name (optional)").filter({ visible: true }).fill("School pick-up");
  await page.getByLabel("Time", { exact: true }).filter({ visible: true }).fill("23:30");
  await page.getByText("Every week", { exact: true }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "Save item" }).click();
  await expect(page.getByText("Item added.").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /School pick-up/ }).first()).toBeVisible();

  // Today shows it; one tap marks it done.
  await nav.getByRole("link", { name: "Today" }).click();
  await expect(page.getByRole("heading", { name: "School pick-up" })).toBeVisible();
  await page.getByRole("button", { name: "Mark done" }).click();
  await expect(page.getByText(/Done by you at/).filter({ visible: true })).toBeVisible();
  // The game layer: a first badge, the shared garden levels up, and the day is complete.
  await expect(page.getByText("New badge").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("First flower").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(/Level 1 · First sprout/).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Day complete").filter({ visible: true })).toBeVisible();

  // Next week it is planned again. Skip that one.
  await nav.getByRole("link", { name: "Calendar" }).click();
  await page.getByRole("link", { name: "Later" }).filter({ visible: true }).click();
  await page.getByRole("link", { name: /School pick-up/ }).filter({ visible: true }).first().click();
  await expect(page.getByText("Planned", { exact: true }).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Skip this one" }).click();
  await expect(page.getByText("Skipped", { exact: true }).filter({ visible: true })).toBeVisible();

  // Change this and future ones: a new time from here on.
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByText("This and following ones").filter({ visible: true }).click();
  await page.getByLabel("Time", { exact: true }).filter({ visible: true }).fill("22:15");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.").filter({ visible: true })).toBeVisible();
  // Skipped one keeps its skip; the week after moves to the new time.
  await page.getByRole("link", { name: "Later" }).filter({ visible: true }).click();
  await expect(page.getByText("10:15 p.m.").filter({ visible: true }).first()).toBeVisible();

  // The effort log has the entry. Edit its note.
  await nav.getByRole("link", { name: "Log" }).click();
  await expect(page.getByText("School pick-up").filter({ visible: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Edit School pick-up" }).click();
  await page.getByLabel("Note (optional)").filter({ visible: true }).fill("Brought a snack");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Entry saved.").filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/edited/).filter({ visible: true })).toBeVisible();

  // Export: CSV download and print view.
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^copaire-log-.*\.csv$/);
  await page.getByRole("link", { name: "Print or save PDF" }).click();
  await expect(page.getByRole("heading", { name: "Effort log" })).toBeVisible();
  await expect(page.getByText("Brought a snack").filter({ visible: true })).toBeVisible();

  // Recap: encouraging, with a streak, and no comparisons.
  await page.goto("/recap");
  await expect(page.getByRole("heading", { name: /Ana, you handled 1 thing/ })).toBeVisible();
  await expect(page.getByText("week with something done").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your badges" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your family garden" })).toBeVisible();
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/winner|leaderboard|score|more than|!/i);
  await page.getByRole("tab", { name: "Family week" }).click();
  await expect(page.getByText(/You at/).filter({ visible: true })).toBeVisible();

  // Family: add the other parent by name.
  await nav.getByRole("link", { name: "Family" }).click();
  await page.getByLabel("Add the other parent").filter({ visible: true }).fill("Sam");
  await page.getByRole("button", { name: "Add", exact: true }).last().click();
  await expect(page.getByText(/Added Sam/).filter({ visible: true })).toBeVisible();
});

test("the calendar month view and empty states read kindly", async ({ page }) => {
  await signUp(page);
  await page.goto("/calendar?view=month");
  await expect(page.getByText("Tap a day to see it.").filter({ visible: true })).toBeVisible();
  await page.goto("/log");
  await expect(page.getByText("Nothing here yet.").filter({ visible: true })).toBeVisible();
  await page.goto("/recap");
  await expect(page.getByRole("heading", { name: "A fresh week" })).toBeVisible();
  await expect(page.getByText("Your first badge comes with your first thing done.").filter({ visible: true })).toBeVisible();
});

test("entries and items can be changed and deleted after they are added", async ({ page }) => {
  await signUp(page);

  // Something unplanned, logged from Today, then changed from Today.
  await page.getByRole("button", { name: "+ Did something else" }).click();
  await page.getByRole("button", { name: "Meal", exact: true }).click();
  await page.getByRole("button", { name: "Save for Mia" }).click();
  await expect(page.getByRole("heading", { name: "Also done today" })).toBeVisible();
  await page.getByRole("link", { name: "Edit Meal" }).click();
  await page.getByLabel("Note (optional)").filter({ visible: true }).fill("Pasta night");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.waitForURL("**/today**");
  await expect(page.getByText("Changes saved.").filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/Pasta night/).filter({ visible: true })).toBeVisible();

  // And deleted.
  await page.getByRole("link", { name: "Edit Meal" }).click();
  await page.getByRole("button", { name: "Delete entry" }).click();
  await page.getByRole("button", { name: "Delete entry" }).click();
  await page.waitForURL("**/today**");
  await expect(page.getByText("Deleted.").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Also done today" })).toHaveCount(0);

  // A planned item, marked done, then its entry deleted from the item itself.
  await page.getByRole("link", { name: "Add item" }).first().click();
  await page.getByText("Pick-up", { exact: true }).filter({ visible: true }).click();
  await page.getByLabel("Name (optional)").filter({ visible: true }).fill("Swim club");
  await page.getByLabel("Time", { exact: true }).filter({ visible: true }).fill("23:45");
  await page.getByRole("button", { name: "Save item" }).click();
  await expect(page.getByRole("heading", { name: "Swim club" })).toBeVisible();
  await page.getByRole("button", { name: "Mark done" }).click();
  await expect(page.getByText(/Done by you at/).filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: /Swim club/ }).filter({ visible: true }).first().click();
  await page.getByRole("link", { name: "Change or delete the entry" }).click();
  await page.getByRole("button", { name: "Delete entry" }).click();
  await page.getByRole("button", { name: "Delete entry" }).click();
  await expect(page.getByText(/Entry deleted/).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Planned", { exact: true }).filter({ visible: true })).toBeVisible();

  // Then the item itself.
  await page.getByRole("button", { name: "Delete item" }).click();
  await page.getByRole("button", { name: "Delete item" }).click();
  await expect(page.getByText("Deleted.").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Swim club/ })).toHaveCount(0);
});

test("a parent invites a grandparent into the family circle, and they play together", async ({ page, browser }) => {
  await signUp(page);
  const nav = page.getByRole("navigation", { name: "Main" });

  // The parent opens the circle, sets a challenge and makes an invite link.
  await nav.getByRole("link", { name: "Circle" }).click();
  await expect(page.getByRole("heading", { name: "Family circle" })).toBeVisible();
  await expect(page.getByText("Start a family streak today").filter({ visible: true })).toBeVisible();
  await page.getByLabel("Challenge", { exact: true }).filter({ visible: true }).fill("Screen-free dinner");
  await page.getByRole("button", { name: "Set challenge" }).click();
  await expect(page.getByText("Screen-free dinner").filter({ visible: true }).first()).toBeVisible();
  await page.getByLabel("Share with the circle").filter({ visible: true }).fill("Mia lost a tooth today.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("Mia lost a tooth today.").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("1-day family streak").filter({ visible: true })).toBeVisible();

  await page.getByRole("link", { name: "Invite", exact: true }).click();
  await page.getByLabel("Their name").filter({ visible: true }).fill("Grandma Jo");
  await page.getByRole("button", { name: "Make invite link" }).click();
  const link = await page.getByRole("textbox", { name: "Invite link" }).inputValue();
  expect(link).toMatch(/\/join\/[A-Za-z0-9_-]{40,}$/);
  await expect(page.getByText("Send this link to Grandma Jo").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Grandma Jo" }).filter({ visible: true })).toBeVisible();

  // Grandma opens the link on her own phone, signs in, and joins.
  const gran = await (await browser.newContext()).newPage();
  await gran.goto(link);
  await expect(gran.getByRole("heading", { name: "You're invited to a family circle" })).toBeVisible();
  await gran.getByRole("button", { name: "Sign in to join" }).click();
  await gran.getByRole("button", { name: "Try it without email" }).click();
  await expect(gran.getByRole("heading", { name: "Join Ana's family circle" })).toBeVisible();
  await expect(gran.getByLabel("Your name").filter({ visible: true })).toHaveValue("Grandma Jo");
  await gran.getByRole("button", { name: "Join the circle" }).click();
  await gran.waitForURL("**/circle**");
  await expect(gran.getByText("Welcome to the family circle, Grandma Jo.").filter({ visible: true })).toBeVisible();
  await expect(gran.getByText("Mia lost a tooth today.").filter({ visible: true })).toBeVisible();

  // She plays: waters the garden, checks in, and posts a drawing.
  await gran.getByRole("button", { name: "Water the garden" }).click();
  await expect(gran.getByText("You watered the garden today.").filter({ visible: true })).toBeVisible();
  await gran.getByRole("button", { name: "Check in today" }).click();
  await expect(gran.getByText("You checked in today.").filter({ visible: true })).toBeVisible();
  await gran.getByRole("link", { name: "Draw it" }).click();
  const board = gran.getByRole("img", { name: /Drawing board/ });
  const box = (await board.boundingBox())!;
  await gran.mouse.move(box.x + 40, box.y + 40);
  await gran.mouse.down();
  await gran.mouse.move(box.x + 120, box.y + 90, { steps: 8 });
  await gran.mouse.move(box.x + 200, box.y + 60, { steps: 8 });
  await gran.mouse.up();
  await gran.getByRole("button", { name: "Post drawing" }).click();
  await gran.waitForURL("**/circle?drawn=1");
  await expect(gran.getByText("Your drawing is in the feed.").filter({ visible: true })).toBeVisible();
  await expect(gran.getByRole("img", { name: /^Drawing: Draw / }).first()).toBeVisible();

  // The family's own log stays with the parents.
  await gran.goto("/log");
  await gran.waitForURL("**/circle");
  await expect(gran.getByRole("navigation", { name: "Main" })).toHaveCount(0);

  // Back with the parent: Grandma's drawing and check-in show, as a team.
  await page.goto("/circle");
  await expect(page.getByText("Grandma Jo").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(/Checked in today: Grandma Jo/).filter({ visible: true })).toBeVisible();
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/winner|leaderboard|score|!/i);
});

test("a new parent takes the tour, then earns and claims a reward", async ({ page }) => {
  // A controllable clock lets the test skip each 10-second "Undo" message.
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "Try it without email" }).click();
  await page.waitForURL("**/setup");
  await page.getByLabel("Your name").filter({ visible: true }).fill("Sam");
  await page.getByLabel("Child 1").filter({ visible: true }).fill("Leo");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.waitForURL("**/today");

  // The tour walks round every tab in the bottom bar.
  await expect(page.getByRole("dialog", { name: "Welcome to Copaire" })).toBeVisible();
  await page.getByRole("button", { name: "Show me round" }).click();
  for (const tab of ["Today", "Calendar", "Log", "Recap", "Circle", "Family"]) {
    await expect(page.getByRole("dialog", { name: tab, exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Next", exact: true }).click();
  }
  await expect(page.getByRole("dialog", { name: "On your own, or together" })).toBeVisible();
  await page.getByRole("button", { name: "Start using Copaire" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // It doesn't come back on its own, but it can be replayed from Family.
  await page.reload();
  await expect(page.getByRole("heading", { name: /today|quiet day/i }).first()).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Welcome to Copaire" })).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Family" }).click();
  await page.getByRole("link", { name: "Replay the tour" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Copaire" })).toBeVisible();
  await page.getByRole("button", { name: "Skip the tour" }).click();

  // Ten logged entries put ten flowers in the jar.
  for (let i = 0; i < 10; i++) {
    await page.getByRole("button", { name: "+ Did something else" }).click();
    await page.getByRole("button", { name: "Meal", exact: true }).click();
    await page.getByRole("button", { name: "Save for Leo" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Undo \(/ })).toBeVisible();
    await page.clock.fastForward("00:11");
  }
  // Ten flowers is enough for a small treat, and Today says so.
  await expect(page.getByText("A treat is ready to claim.").filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: /Your rewards/ }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "Your rewards" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /10\s*flowers in your jar/ })).toBeVisible();

  // Add one of your own, then claim a small treat.
  await page.getByLabel("What's the treat?").filter({ visible: true }).fill("A swim on my own");
  await page.getByRole("button", { name: "Add reward" }).click();
  await expect(page.getByText("Reward added.").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Claim A swim on my own" }).click();
  await expect(page.getByRole("dialog", { name: "A swim on my own" })).toBeVisible();
  await page.getByRole("button", { name: "Back to my rewards" }).click();
  await expect(page.getByRole("heading", { name: /0\s*flowers in your jar/ })).toBeVisible();

  // A claim made by mistake can be undone.
  await page.getByRole("button", { name: "Undo claim: A swim on my own" }).click();
  await expect(page.getByText("Claim undone.", { exact: false }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /10\s*flowers in your jar/ })).toBeVisible();
});

test("a parent finds who did what, plans a holiday and sends it to the other parent", async ({ page, browser }) => {
  await signUp(page);

  // Log a meal, then ask who did it from the box at the top of Today.
  await page.getByRole("button", { name: "+ Did something else" }).click();
  await page.getByRole("button", { name: "Meal", exact: true }).click();
  await page.getByRole("button", { name: "Save for Mia" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Ask who did what" }).filter({ visible: true }).fill("did anyone make a meal?");
  await page.getByRole("button", { name: "Find", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("link", { name: /You · Today/ }).filter({ visible: true }).first()).toBeVisible();

  // A ready-made holiday plan fills the calendar.
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Calendar" }).click();
  await page.getByRole("link", { name: /^Plans/ }).filter({ visible: true }).click();
  await page.getByRole("link", { name: /Holiday split/ }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "Make the plan" }).click();
  await page.waitForURL("**/plans/*");
  await expect(page.getByText("Plan made.", { exact: false }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Christmas holidays" })).toBeVisible();

  // Send it: the other parent opens it with no account and asks for a change.
  await page.getByRole("button", { name: "Make a link" }).click();
  const link = await page.getByLabel("Plan link").filter({ visible: true }).inputValue();
  expect(link).toMatch(/\/plan\/[A-Za-z0-9_-]{40,}$/);
  const other = await browser.newContext();
  const sam = await other.newPage();
  await sam.goto(link);
  await expect(sam.getByText("Ana sent you a plan")).toBeVisible();
  await expect(sam.getByRole("heading", { name: "Christmas holidays" })).toBeVisible();
  await sam.getByRole("button", { name: "Ask for a change" }).click();
  await sam.getByLabel("What would you like to change?").fill("Could the handover be a day later?");
  await sam.getByRole("button", { name: "Send my note" }).click();
  await expect(sam.getByText(/Sent\. They'll see your note/)).toBeVisible();
  await other.close();

  await page.reload();
  await expect(page.getByText("The other parent asked for a change")).toBeVisible();
  await expect(page.getByText("Could the handover be a day later?", { exact: false })).toBeVisible();
});
