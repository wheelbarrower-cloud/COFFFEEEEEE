import path from "node:path";
import { expect, type Browser, type BrowserContextOptions, type Page, type TestInfo } from "@playwright/test";
import { Client } from "pg";

/** The local Supabase started by `npx supabase start` (its default keys; CI passes its own). */
const DB_URL = process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

export const PASSWORD = "coffee-pass-123";

/** Runs SQL against the local database, for setup and for checking what the app saved. */
export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const client = new Client({ connectionString: DB_URL });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
}

/** First column of the first row. */
export async function value<T = unknown>(text: string, params: unknown[] = []): Promise<T> {
  const rows = await sql(text, params);
  return Object.values(rows[0] ?? {})[0] as T;
}

export const fixture = (name: string) => path.join(__dirname, "fixtures", name);

/** A separate browser profile, so each test person has their own sign-in. */
export async function person(browser: Browser, info: TestInfo, options: BrowserContextOptions = {}) {
  const context = await browser.newContext({
    baseURL: info.project.use.baseURL,
    viewport: { width: 390, height: 844 },
    permissions: ["camera"],
    ...options,
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return { context, page, errors };
}

/** Creates an account (with the 16+ and terms box), finishes onboarding and lands on the feed. */
export async function signUp(page: Page, email: string, topics = ["Espresso", "Latte art"]) {
  await page.goto("/login");
  await page.getByRole("button", { name: "New here? Create an account" }).click();
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(PASSWORD);
  await page.locator("form input[type=checkbox]").check();
  await page.locator("form button[type=submit]").click();
  await page.waitForURL("**/welcome");
  for (const topic of topics) await page.locator(`button[aria-pressed]:has-text("${topic}")`).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Step 2 of 2")).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await page.waitForURL((url) => url.pathname === "/");
}

export async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(PASSWORD);
  await page.locator("form button[type=submit]").click();
  await page.waitForURL("**/profile");
}

export async function rename(page: Page, username: string) {
  await page.goto("/profile");
  await page.getByRole("button", { name: "Edit profile" }).click();
  await page.locator("input[pattern]").fill(username);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(`@${username}`).first()).toBeVisible();
}

type Coffee = {
  title: string;
  beans?: string;
  roaster?: string;
  method?: string;
  cafe?: string;
  brew?: [dose?: string, yieldG?: string, time?: string, temp?: string];
  rating?: number;
};

/** Fills New post and publishes; expects to land on the feed. */
export async function publish(page: Page, c: Coffee) {
  await page.locator('input[maxlength="120"]').fill(c.title);
  if (c.beans) await page.getByPlaceholder("e.g. Ethiopia Guji").fill(c.beans);
  if (c.roaster) await page.locator('label:has-text("Roaster") input').fill(c.roaster);
  if (c.method) await page.locator('label:has-text("Method") select').selectOption(c.method);
  if (c.cafe) await page.locator('label:has-text("Café") select').selectOption({ label: c.cafe });
  const brew = page.locator('input[inputmode="decimal"]');
  for (const [i, v] of (c.brew ?? []).entries()) if (v) await brew.nth(i).fill(v);
  if (c.rating) await page.locator(`[role=radiogroup][aria-label="Rate the beans"] [aria-label="${c.rating}"]`).click();
  await page.getByRole("button", { name: "Publish" }).click();
  await page.waitForURL((url) => url.pathname === "/", { timeout: 60_000 });
}

/** Picks a file from the gallery on the camera screen and waits for New post. */
export async function fromGallery(page: Page, file: string) {
  // stay on the screen if we're already there: "Join the challenge" keeps its choice in memory
  if (new URL(page.url()).pathname !== "/camera") await page.goto("/camera");
  await page.locator("input[type=file]").setInputFiles(fixture(file));
  await page.waitForURL("**/new");
}

/**
 * Calls the database API directly as the person signed in on this page, the way a modified
 * app could, to check that the access rules hold.
 */
export async function asSignedIn(page: Page, path: string, init: { method: string; body?: unknown }) {
  const token = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.endsWith("-auth-token"));
    return key ? (JSON.parse(localStorage.getItem(key) ?? "{}").access_token as string) : null;
  });
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: init.method,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}
