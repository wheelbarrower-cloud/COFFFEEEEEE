// Runs against a build without Supabase keys: the app runs as a demo in the browser, with sample
// posts, cafés and people, and accounts kept in this browser's storage.
import { expect, test, type Page } from "@playwright/test";
import { fixture } from "./helpers";

const ROUTES = [
  "/",
  "/map",
  "/camera",
  "/new",
  "/saved",
  "/profile",
  "/settings",
  "/welcome",
  "/privacy",
  "/terms",
  "/credits",
  "/login",
  "/search",
  "/notifications",
  "/challenge",
  "/moderation",
  "/cafe/c1",
  "/u/nico.brews",
];

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${page.url()}: ${m.text()}`));
  return errors;
}

async function visitAll(page: Page) {
  for (const route of ROUTES) {
    const res = await page.goto(route);
    expect(res?.status(), route).toBe(200);
    // let the screen load its data before moving on
    await page.waitForLoadState("networkidle");
  }
}

test("every screen opens without errors, signed out and in the demo account", async ({ page }) => {
  const errors = watchErrors(page);
  await visitAll(page);
  await page.goto("/login");
  await page.getByRole("button", { name: "Try the demo account" }).click();
  await page.waitForURL("**/profile");
  await expect(page.getByRole("button", { name: "Edit profile" })).toBeVisible();
  await visitAll(page);
  expect(errors).toEqual([]);
});

test("the feed shows sample posts and keeps loading more", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("section").first()).toBeVisible();
  await expect(page.locator("section").first().locator("img").first()).toBeVisible();
  const before = await page.locator("section").count();
  // the feed scrolls inside its own container, the parent of the post cards
  await page.locator("section").first().locator("..").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect.poll(() => page.locator("section").count()).toBeGreaterThan(before);
});

test("a new demo account signs up, picks topics, posts from the gallery and sees it in the feed", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await page.locator("input[type=email]").fill("ania@example.com");
  await page.locator("input[type=password]").fill("coffee-pass-123");
  const submit = page.locator("form button[type=submit]");
  await expect(submit).toBeDisabled();
  await page.locator("form input[type=checkbox]").check();
  await submit.click();
  await page.waitForURL("**/welcome");

  const next = page.getByRole("button", { name: "Next" });
  await expect(next).toBeDisabled();
  await page.locator('button[aria-pressed]:has-text("Espresso")').click();
  await page.locator('button[aria-pressed]:has-text("Gear")').click();
  await next.click();
  await expect(page.getByText("Step 2 of 2")).toBeVisible();
  await page.locator("li button").first().click();
  await expect(page.locator('li button[aria-pressed="true"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Done" }).click();
  await page.waitForURL((url) => url.pathname === "/");

  await page.goto("/camera");
  await page.locator("input[type=file]").setInputFiles(fixture("cup.jpg"));
  await page.waitForURL("**/new");
  await page.locator('input[maxlength="120"]').fill("First demo cup");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Add at least 2 coffee details.")).toBeVisible();
  await page.getByPlaceholder("e.g. Ethiopia Guji").fill("Kenya Nyeri");
  await page.locator('label:has-text("Roaster") input').fill("Hayb");
  await page.getByRole("button", { name: "Publish" }).click();
  await page.waitForURL((url) => url.pathname === "/");
  await expect(page.locator('h2:has-text("First demo cup")').first()).toBeVisible();

  // it's on the profile too, and survives a reload
  await page.goto("/profile");
  await expect(page.getByText("@ania").first()).toBeVisible();
  await page.reload();
  const posts = () => page.locator('main a[href^="/p/"]').evaluateAll((as) => new Set(as.map((a) => a.getAttribute("href"))).size);
  await expect.poll(posts).toBe(1);
  expect(errors).toEqual([]);
});

test("likes, saves and comments in the demo account", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Try the demo account" }).click();
  await page.waitForURL("**/profile");
  await page.goto("/");
  const first = page.locator("section").first();
  const like = first.getByRole("button", { name: "Like" });
  const pressed = await like.getAttribute("aria-pressed");
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", pressed === "true" ? "false" : "true");
  await first.getByRole("button", { name: "Comments" }).click();
  await page.getByPlaceholder("Add a comment").fill("Lovely crema");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("Lovely crema")).toBeVisible();
});

test("settings: language and theme", async ({ page }) => {
  await page.goto("/settings");
  await page.locator("button[lang=pl]").click();
  await expect(page.locator("h1")).toHaveText("Ustawienia");
  await page.locator("button[lang=en]").click();
  await expect(page.locator("h1")).toHaveText("Settings");
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("radio", { name: "Automatic" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /./);
});

test("the offline bar appears without a connection", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator("section").first()).toBeVisible();
  const bar = page.getByRole("status").filter({ hasText: "You're offline" });
  await context.setOffline(true);
  await expect(bar).toBeVisible();
  await context.setOffline(false);
  await expect(bar).toHaveCount(0);
});
