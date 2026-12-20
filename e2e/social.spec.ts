// Accounts, posting, likes, comments, saves, reviews, reports, follows, blocking and moderation.
import { expect, test, type Page } from "@playwright/test";
import { fixture, fromGallery, person, publish, rename, signUp, sql } from "./helpers";

test.describe.configure({ mode: "serial" });

let a: Page; // ania: posts
let b: Page; // bartek: reacts

test("ania signs up, edits her profile and posts a photo, a camera shot and a video", async ({ browser }, info) => {
  a = (await person(browser, info)).page;
  await signUp(a, "ania@test.local");
  await rename(a, "ania.brews");
  await a.getByRole("button", { name: "Edit profile" }).click();
  await a.locator("textarea").fill("Flat whites and rosettas");
  await a.getByRole("button", { name: "Save changes" }).click();
  await expect(a.getByText("Flat whites and rosettas")).toBeVisible();

  await fromGallery(a, "cup.jpg");
  await publish(a, { title: "Gallery rosetta", beans: "Kenya Nyeri", roaster: "Hayb", cafe: "Kafo" });
  await expect(a.locator('h2:has-text("Gallery rosetta")').first()).toBeVisible();

  await a.goto("/camera");
  await a.getByRole("button", { name: "Start camera" }).first().click();
  await a.getByRole("button", { name: "Take photo" }).click();
  await a.getByRole("button", { name: "Share to feed" }).click();
  await a.waitForURL("**/new");
  await publish(a, { title: "Camera tulip", beans: "Kenya Nyeri", roaster: "Hayb" });
  await expect(a.locator('h2:has-text("Camera tulip")').first()).toBeVisible();

  await a.goto("/camera");
  await a.locator("input[type=file]").setInputFiles(fixture("clip.mp4"));
  await a.waitForURL("**/new");
  await publish(a, { title: "V60 bloom clip", beans: "Kenya Nyeri", method: "v60" });
  const first = a.locator("section").first();
  await expect(first.locator("video")).toHaveCount(1);
  await expect(first.getByText(/Video · 0:0\d/)).toBeVisible();
});

test("bartek likes, saves, comments and reviews a café; a second review is refused", async ({ browser }, info) => {
  b = (await person(browser, info)).page;
  await signUp(b, "bartek@test.local");
  const first = b.locator("section").first();
  await first.getByRole("button", { name: "Like" }).click();
  await first.getByRole("button", { name: "Save" }).click();
  await first.getByRole("button", { name: "Comments" }).click();
  await b.getByPlaceholder("Add a comment").fill("Lovely bloom");
  await b.locator('form button:has-text("Post")').click();
  await expect(b.getByRole("dialog").getByText("Lovely bloom")).toBeVisible();
  await b.keyboard.press("Escape");

  await b.goto("/saved");
  await expect(b.locator('main a[href^="/p/"]')).toHaveCount(1);

  await b.goto("/map");
  await b.getByRole("button", { name: "List" }).click();
  await b.getByText("Kafo · Kazimierz").click();
  await b.locator('[role=radio][aria-label="4"]').click();
  await b.getByPlaceholder("Write a review").fill("Great espresso, friendly staff.");
  await b.locator('form button:has-text("Post")').click();
  await expect(b.getByText("Great espresso, friendly staff.")).toBeVisible();
  await b.getByPlaceholder("Write a review").fill("Second try");
  await b.locator('form button:has-text("Post")').click();
  await expect(b.getByText("You've already reviewed this café.")).toBeVisible();

  // the count reads "1 review", and "1 recenzja" in Polish
  await b.reload();
  await expect(b.locator("main")).toContainText(/4 · 1 review(?!s)/);
  await b.evaluate(() => localStorage.setItem("crema.locale", "pl"));
  await b.reload();
  await expect(b.locator("main")).toContainText(/4 · 1 recenzja/);
  await b.evaluate(() => localStorage.setItem("crema.locale", "en"));
});

test("a report, a follow, and blocking hides the blocked person's posts", async () => {
  await b.goto("/");
  await b.locator("section").first().getByRole("button", { name: "More" }).click();
  await b.getByRole("dialog").getByRole("button", { name: "Report", exact: true }).click();
  await b.getByRole("dialog").getByRole("button", { name: "Spam", exact: true }).click();
  await expect(b.getByText("Thanks. We'll take a look.")).toBeVisible();

  await a.goto("/");
  const first = a.locator("section").first();
  await expect(first.getByRole("button", { name: "Like" })).toContainText("1");
  await expect(first.getByRole("button", { name: "Comments" })).toContainText("1");

  await a.goto("/u/bartek");
  await a.getByRole("button", { name: "Follow" }).click();
  await expect(a.getByRole("button", { name: "Following" })).toBeVisible();

  await b.goto("/");
  await b.locator("section").first().getByRole("button", { name: "More" }).click();
  await b.getByRole("button", { name: "Block @ania.brews" }).click();
  // all her posts leave the feed straight away, and stay away after a reload
  await expect(b.locator("section", { hasText: "@ania.brews" })).toHaveCount(0);
  await b.reload();
  // other test files may have left posts in the feed, so look for ania's posts specifically
  await expect(b.locator("section").first().or(b.getByText("Nothing here yet"))).toBeVisible();
  await expect(b.locator("section", { hasText: "@ania.brews" })).toHaveCount(0);
});

test("a moderator keeps a reported post, and signed-out likes ask to sign in", async ({ browser }, info) => {
  await sql("update public.profiles set is_moderator = true where username = 'ania.brews'");
  await a.goto("/profile");
  await a.getByRole("link", { name: "Reports to review" }).click();
  const report = a.locator('li:has-text("spam")');
  await expect(report).toHaveCount(1);
  await report.getByRole("button", { name: "Keep" }).click();
  await expect(report).toHaveCount(0);

  const guest = (await person(browser, info)).page;
  await guest.goto("/");
  await guest.locator("section").first().getByRole("button", { name: "Like" }).click();
  await guest.waitForURL("**/login");
});
