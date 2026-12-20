// Runs against a build without Supabase keys: the app must work on its built-in sample data.
import { expect, test } from "@playwright/test";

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
  "/login",
  "/search",
  "/notifications",
  "/challenge",
  "/moderation",
];

test("every screen opens without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${page.url()}: ${m.text()}`));
  for (const route of ROUTES) {
    const res = await page.goto(route);
    expect(res?.status(), route).toBe(200);
  }
  expect(errors).toEqual([]);
});

test("the feed shows sample posts and keeps loading more", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("section").first()).toBeVisible();
  const before = await page.locator("section").count();
  // the feed scrolls inside its own container, the parent of the post cards
  await page.locator("section").first().locator("..").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect.poll(() => page.locator("section").count()).toBeGreaterThan(before);
});

test("onboarding and settings work without an account", async ({ page }) => {
  await page.goto("/welcome");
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

  await page.goto("/settings");
  await page.locator("button[lang=pl]").click();
  await expect(page.locator("h1")).toHaveText("Ustawienia");
  await page.locator("button[lang=en]").click();
  await expect(page.locator("h1")).toHaveText("Settings");
});

test("the offline bar appears without a connection", async ({ page, context }) => {
  await page.goto("/");
  await context.setOffline(true);
  await expect(page.getByRole("status")).toContainText("You're offline");
  await context.setOffline(false);
  await expect(page.getByRole("status")).toHaveCount(0);
});
