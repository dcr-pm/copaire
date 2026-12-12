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
