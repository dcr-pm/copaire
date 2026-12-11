import { expect, test, type Page } from "@playwright/test";

// Next.js keeps recently visited screens in the page, hidden, so text and label
// lookups below only match what is visible.

/**
 * Milestone 2 main flows, as one parent on a phone-sized screen:
 * set up, add a repeating item, mark it done, skip one, change future ones,
 * edit the log, export it, and read the recap.
 */

async function signUp(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Try it without email" }).click();
  await page.waitForURL("**/setup");
  await page.getByLabel("Your name").filter({ visible: true }).fill("Ana");
  await page.getByLabel("Child 1").filter({ visible: true }).fill("Mia");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.waitForURL("**/today");
}

test("set up, plan a repeating item, and keep a record", async ({ page }) => {
  await signUp(page);
  const nav = page.getByRole("navigation", { name: "Main" });

  // Add a weekly pick-up from the calendar, starting today.
  await page.getByRole("link", { name: "Calendar", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();
  await page.getByRole("link", { name: "Add item" }).filter({ visible: true }).first().click();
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
  await expect(page.getByText("Marked done · +15 XP").filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/Done by you at/).filter({ visible: true })).toBeVisible();

  // Next week it is planned again. Skip that one.
  await nav.getByRole("link", { name: "Today" }).click();
  await page.getByRole("link", { name: "Calendar", exact: true }).filter({ visible: true }).click();
  await page.getByRole("link", { name: "Later" }).click();
  await page.getByRole("link", { name: /School pick-up/ }).first().click();
  await expect(page.getByText("Planned", { exact: true }).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Skip this one" }).click();
  await expect(page.getByText("Skipped", { exact: true }).filter({ visible: true })).toBeVisible();

  // Change this and future ones: a new time from here on.
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByText("This and future ones").filter({ visible: true }).click();
  await page.getByLabel("Time", { exact: true }).filter({ visible: true }).fill("22:15");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.").filter({ visible: true })).toBeVisible();
  // Skipped one keeps its skip; the week after moves to the new time.
  await page.getByRole("link", { name: "Later" }).click();
  await expect(page.getByText("10:15 p.m.").filter({ visible: true }).first()).toBeVisible();

  // The effort log has the entry. Edit its note.
  await nav.getByRole("link", { name: "Today" }).click();
  await page.getByRole("link", { name: "Effort log" }).filter({ visible: true }).click();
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
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/winner|leaderboard|score|more than|!/i);
  await page.getByRole("tab", { name: "Family week" }).click();
  await expect(page.getByText(/You at/).filter({ visible: true })).toBeVisible();

  // Scores: the family goal counts everything together; head-to-head is off.
  await nav.getByRole("link", { name: "Scores" }).click();
  await expect(page.getByText(/1 of 40 things done together/).filter({ visible: true })).toBeVisible();
  await page.getByRole("tab", { name: "Head-to-head" }).click();
  await expect(page.getByRole("heading", { name: "Friendly competition is off" })).toBeVisible();

  // Awards: level, badges with progress, and how XP works.
  await nav.getByRole("link", { name: "Awards" }).click();
  await expect(page.getByRole("heading", { name: "Badges · 0 of 12" })).toBeVisible();
  await expect(page.getByText("1 of 10").filter({ visible: true }).first()).toBeVisible();

  // Family: add the other parent by name.
  await nav.getByRole("link", { name: "Family" }).click();
  await page.getByLabel("Add the other parent").filter({ visible: true }).fill("Sam");
  await page.getByRole("button", { name: "Add", exact: true }).last().click();
  await expect(page.getByText(/Added Sam/).filter({ visible: true })).toBeVisible();

  // Care time: start and stop the timer; the session goes in the effort log.
  await nav.getByRole("link", { name: "Today" }).click();
  await page.getByRole("button", { name: "Start care time" }).click();
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page.getByText(/Running ·/).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Stop timer" }).click();
  await expect(page.getByRole("button", { name: "Start care time" })).toBeVisible();
  await page.getByRole("link", { name: "Effort log" }).filter({ visible: true }).click();
  await expect(page.getByText("Care time", { exact: true }).filter({ visible: true }).first()).toBeVisible();

  // Money: log an expense, see the balance, settle up, download.
  await nav.getByRole("link", { name: "Money" }).click();
  await page.getByRole("link", { name: "Add expense" }).click();
  await page.getByRole("button", { name: "$45" }).click();
  await page.getByText("Activity", { exact: true }).filter({ visible: true }).click();
  await page.getByText("Mia", { exact: true }).filter({ visible: true }).click();
  await page.getByLabel("Description (optional)").filter({ visible: true }).fill("Hockey sign-up");
  await page.getByRole("button", { name: "Add expense" }).click();
  await page.waitForTimeout(3000);
  console.log("DEBUG money:", page.url(), (await page.locator("main").innerText()).slice(0, 600));
  await expect(page.getByText("Expense added.").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sam owes you $22.50" })).toBeVisible();
  await page.getByRole("link", { name: "Record a settle-up" }).click();
  await page.getByRole("button", { name: "Record settle-up" }).click();
  await expect(page.getByRole("heading", { name: "All square" })).toBeVisible();
  const expenses = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download CSV" }).click();
  expect((await expenses).suggestedFilename()).toMatch(/^copaire-expenses-.*\.csv$/);
});

test("the calendar month view and empty states read kindly", async ({ page }) => {
  await signUp(page);
  await page.goto("/calendar?view=month");
  await expect(page.getByText("Tap a day to see it.").filter({ visible: true })).toBeVisible();
  await page.goto("/log");
  await expect(page.getByText("Nothing here yet.").filter({ visible: true })).toBeVisible();
  await page.goto("/recap");
  await expect(page.getByRole("heading", { name: "A fresh week" })).toBeVisible();
});
