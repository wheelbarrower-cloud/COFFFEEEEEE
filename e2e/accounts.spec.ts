// Sign-up consent, onboarding, coffee details, comment settings, report notices,
// offline posting, data download, account deletion and the legal pages.
import fs from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { fixture, PASSWORD, person, sql, value } from "./helpers";

test.describe.configure({ mode: "serial" });

let zosia: Page; // posts and changes her settings
let piotr: Page; // comments, reports, moderates, posts offline and deletes his account
let piotrContext: BrowserContext;
const errors: string[] = [];

const brew = (page: Page) => page.locator('input[inputmode="decimal"]');
const postId = (title: string) => value<string>("select id from public.posts where title = $1", [title]);

/** Login screen up to /welcome, checking the consent box on the way. */
async function createAccount(page: Page, email: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: "New here? Create an account" }).click();
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(PASSWORD);
  const submit = page.locator("form button[type=submit]");
  await expect(submit).toBeDisabled();
  const links = await page.locator("form label a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(links).toEqual(expect.arrayContaining(["/terms", "/privacy"]));
  await page.locator("form input[type=checkbox]").check();
  await submit.click();
  await page.waitForURL("**/welcome");
}

async function pickTopics(page: Page, topics: string[]) {
  const next = page.getByRole("button", { name: "Next" });
  await expect(next).toBeDisabled();
  for (const topic of topics) await page.locator(`button[aria-pressed]:has-text("${topic}")`).click();
  await next.click();
  await expect(page.getByText("Step 2 of 2")).toBeVisible();
}

test("sign-up needs consent, stores it, and onboarding saves topics once", async ({ browser }, info) => {
  const p = await person(browser, info);
  zosia = p.page;
  zosia.on("pageerror", (e) => errors.push(`zosia: ${e.message}`));
  await createAccount(zosia, "zosia@test.local");
  expect(await value("select raw_user_meta_data->>'terms_version' from auth.users where email = 'zosia@test.local'")).toBe("2026-12-20");
  expect(await value("select raw_user_meta_data->>'terms_accepted_at' from auth.users where email = 'zosia@test.local'")).toBeTruthy();

  await pickTopics(zosia, ["Espresso", "Latte art"]);
  expect(await value("select array_to_string(interests, ',') from public.profiles where username = 'zosia'")).toBe("espresso,latte_art");
  await zosia.getByRole("button", { name: "Done" }).click();
  await zosia.waitForURL((url) => url.pathname === "/");
  await zosia.goto("/profile");
  await expect(zosia.getByRole("button", { name: "Edit profile" })).toBeVisible();
  expect(new URL(zosia.url()).pathname).toBe("/profile");
});

test("a camera post needs coffee details; a cropped gallery photo is square; averages group the beans", async () => {
  await zosia.goto("/camera");
  await expect(zosia.getByText("Coffee & places")).toBeVisible();
  await zosia.getByRole("button", { name: "Start camera" }).first().click();
  await zosia.locator('[role=radiogroup][aria-label="Filters"] [role=radio]:has-text("Warm")').click();
  await zosia.getByRole("button", { name: "Take photo" }).click();
  await zosia.getByRole("button", { name: "Share to feed" }).click();
  await zosia.waitForURL("**/new");
  await zosia.locator('input[maxlength="120"]').fill("Morning rosetta");
  await zosia.getByRole("button", { name: "Publish" }).click();
  await expect(zosia.getByText("Add at least 2 coffee details.")).toBeVisible();

  await zosia.getByPlaceholder("e.g. Ethiopia Guji").fill("Ethiopia Guji");
  await zosia.locator('label:has-text("Roaster") input').fill("Coffeelab");
  await zosia.locator('label:has-text("Method") select').selectOption("espresso");
  for (const [i, v] of ["18", "36", "28", "93"].entries()) await brew(zosia).nth(i).fill(v);
  await zosia.locator('[role=radiogroup][aria-label="Rate the beans"] [aria-label="5"]').click();
  await zosia.getByRole("button", { name: "Publish" }).click();
  await zosia.waitForURL((url) => url.pathname === "/", { timeout: 60_000 });
  await expect(zosia.getByText("☕ Ethiopia Guji · Coffeelab").first()).toBeVisible();

  await zosia.goto("/camera");
  await zosia.locator("input[type=file]").setInputFiles(fixture("cup.jpg"));
  await zosia.waitForURL("**/new");
  await expect(zosia.getByText("Move and zoom until the cup fills the circle.")).toBeVisible();
  await zosia.locator("input[type=range]").fill("1.6");
  await zosia.locator('input[maxlength="120"]').fill("Guji at home");
  await zosia.getByPlaceholder("e.g. Ethiopia Guji").fill(" ethiopia guji ");
  await zosia.locator('label:has-text("Roaster") input').fill("COFFEELAB");
  await brew(zosia).nth(0).fill("20");
  await brew(zosia).nth(1).fill("44");
  await zosia.locator('[role=radiogroup][aria-label="Rate the beans"] [aria-label="4"]').click();
  await zosia.getByRole("button", { name: "Publish" }).click();
  await zosia.waitForURL((url) => url.pathname === "/", { timeout: 60_000 });

  const first = zosia.locator("section").first();
  await expect(first.locator('h2:has-text("Guji at home")')).toBeVisible();
  const size = await first.locator("img").first().evaluate(async (img: HTMLImageElement) => {
    await img.decode().catch(() => {});
    return [img.naturalWidth, img.naturalHeight];
  });
  expect(size[0]).toBeGreaterThan(0);
  expect(size[0]).toBe(size[1]);

  await first.locator('button:has-text("☕")').click();
  const sheet = zosia.getByRole("dialog");
  await expect(sheet).toContainText("Community averages · from 2 posts");
  await expect(sheet).toContainText("4.5 / 5");
  await expect(sheet).toContainText("1:2.1");
  await zosia.keyboard.press("Escape");
});

test("comment settings: nobody, then only people the author follows", async ({ browser }, info) => {
  await zosia.goto("/settings");
  await zosia.getByRole("button", { name: "Who can comment" }).click();
  await zosia.locator('label:has-text("Nobody")').click();
  await expect.poll(() => value("select comment_policy from public.profiles where username = 'zosia'")).toBe("nobody");

  const p = await person(browser, info);
  piotr = p.page;
  piotrContext = p.context;
  piotr.on("pageerror", (e) => errors.push(`piotr: ${e.message}`));
  await createAccount(piotr, "piotr@test.local");
  await pickTopics(piotr, ["Espresso", "Cafés"]);
  const suggestion = piotr.locator('li:has-text("zosia")');
  await expect(suggestion).toBeVisible();
  await suggestion.getByRole("button").click();
  await expect
    .poll(() => value("select count(*)::int from public.follows f join public.profiles p on p.id = f.follower_id where p.username = 'piotr'"))
    .toBe(1);
  await piotr.getByRole("button", { name: "Done" }).click();
  await piotr.waitForURL((url) => url.pathname === "/");

  const latest = await postId("Guji at home");
  await piotr.goto(`/p/${latest}`);
  await piotr.getByRole("button", { name: "Comments" }).click();
  const dialog = piotr.getByRole("dialog");
  await expect(dialog.getByText("The author has limited who can comment on this post.")).toBeVisible();
  await expect(dialog.locator("input")).toHaveCount(0);
  await piotr.keyboard.press("Escape");

  await sql("update public.profiles set comment_policy = 'following' where username = 'zosia'");
  await piotr.reload();
  await piotr.getByRole("button", { name: "Comments" }).click();
  await piotr.getByPlaceholder("Add a comment").fill("Looks great");
  await piotr.locator('form button:has-text("Post")').click();
  await expect(dialog.getByText("The author has limited who can comment on this post.")).toBeVisible();

  await sql(
    `insert into public.follows (follower_id, followee_id)
     select a.id, b.id from public.profiles a, public.profiles b where a.username = 'zosia' and b.username = 'piotr'`,
  );
  await piotr.locator('form button:has-text("Post")').click();
  await expect(dialog.getByText("Looks great")).toBeVisible();
  await piotr.keyboard.press("Escape");
});

test("three reports hide a post, the author is told why, and the reporter hears the outcome", async () => {
  const reported = await postId("Morning rosetta");
  await piotr.goto(`/p/${reported}`);
  await piotr.getByRole("button", { name: "More" }).first().click();
  await piotr.getByRole("dialog").getByRole("button", { name: "Report", exact: true }).click();
  await piotr.getByRole("dialog").getByRole("button", { name: "Spam", exact: true }).click();
  await expect(piotr.getByText("Thanks. We'll take a look.")).toBeVisible();

  // two more people report it
  const others = await sql<{ id: string }>(
    `insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
     select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', e, '{}', now(), now()
     from unnest(array['reporter1@test.local', 'reporter2@test.local']) e
     returning id`,
  );
  await sql(
    `insert into public.reports (reporter_id, target_type, target_id, reason)
     values ($1, 'post', $3, 'spam'), ($2, 'post', $3, 'not_coffee')`,
    [others[0].id, others[1].id, reported],
  );
  expect(await value("select hidden from public.posts where id = $1", [reported])).toBe(true);

  await zosia.goto("/notifications");
  await expect(zosia.locator("main")).toContainText("Your post was hidden after reports. Reason: Spam.");
  await expect(zosia.locator("main")).toContainText("See how to appeal");
  await zosia.getByText("Think it").click();
  await zosia.waitForURL("**/terms#moderation");
  await expect(zosia.locator("#moderation")).toHaveCount(1);

  await sql("update public.profiles set is_moderator = true where username = 'piotr'");
  await piotr.goto("/moderation");
  await piotr.locator("li", { hasText: "Morning rosetta" }).first().getByRole("button", { name: "Keep" }).click();
  await expect.poll(() => value("select hidden from public.posts where id = $1", [reported])).toBe(false);
  await piotr.goto("/notifications");
  await expect(
    piotr.getByText("Thanks for your report. We reviewed it, and the content stays up because it doesn't break our rules."),
  ).toBeVisible();
});

test("search shows your topics, and the data download has your profile, posts and files", async () => {
  await zosia.goto("/search");
  await expect(zosia.getByText("Your topics")).toBeVisible();
  await expect(zosia.getByRole("button", { name: "Latte art" })).toBeVisible();

  await zosia.goto("/settings");
  const [download] = await Promise.all([zosia.waitForEvent("download"), zosia.getByRole("button", { name: "Download my data" }).click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), "utf8"));
  expect(data.profile?.username).toBe("zosia");
  expect(data.account?.email).toBe("zosia@test.local");
  expect(data.posts).toHaveLength(2);
  expect(data.files.length).toBeGreaterThanOrEqual(2);
});

test("a post written offline is sent once when the connection is back", async () => {
  await piotr.goto("/camera");
  await piotr.locator("input[type=file]").setInputFiles(fixture("cup.jpg"));
  await piotr.waitForURL("**/new");
  await piotr.locator('input[maxlength="120"]').fill("Offline flat white");
  await piotr.getByPlaceholder("e.g. Ethiopia Guji").fill("Brazil Cerrado");
  await piotr.locator('label:has-text("Roaster") input').fill("Hayb");
  await piotrContext.setOffline(true);
  await expect(piotr.getByText("You're offline. Some things won't load until you reconnect.")).toBeVisible();
  await piotr.getByRole("button", { name: "Publish" }).click();
  await expect(piotr.getByText("No connection")).toBeVisible();
  await piotr.getByRole("button", { name: "Try again" }).click();
  await piotrContext.setOffline(false);
  await piotr.waitForURL((url) => url.pathname === "/", { timeout: 60_000 });
  expect(await value("select count(*)::int from public.posts where title = 'Offline flat white'")).toBe(1);
});

test("deleting an account removes the profile, posts and files, and signs out", async () => {
  const id = await value<string>("select id from public.profiles where username = 'piotr'");
  expect(await value("select count(*)::int from storage.objects where bucket_id = 'media' and name like $1", [`${id}/%`])).toBeGreaterThan(0);
  await piotr.goto("/settings");
  await piotr.getByRole("button", { name: "Delete account" }).click();
  const confirm = piotr.locator("[role=dialog] button[type=submit]");
  await expect(confirm).toBeDisabled();
  await piotr.locator("[role=dialog] input").fill("delete");
  await confirm.click();
  await piotr.waitForURL((url) => url.pathname === "/");
  const left = await sql(
    `select (select count(*) from auth.users where id = $1)::int as users,
            (select count(*) from public.profiles where id = $1)::int as profiles,
            (select count(*) from public.posts where author_id = $1)::int as posts,
            (select count(*) from storage.objects where bucket_id = 'media' and name like $1 || '/%')::int as files`,
    [id],
  );
  expect(left[0]).toEqual({ users: 0, profiles: 0, posts: 0, files: 0 });
  const tokens = await piotr.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("auth-token")).length);
  expect(tokens).toBe(0);
});

test("privacy policy and terms render, in English and Polish", async () => {
  await zosia.goto("/privacy");
  await expect(zosia.locator('h1:has-text("Privacy policy")')).toBeVisible();
  await expect(zosia.locator("article li[id]")).toHaveCount(10);
  await zosia.goto("/settings");
  await zosia.locator("button[lang=pl]").click();
  await zosia.goto("/terms");
  await expect(zosia.locator('h1:has-text("Regulamin")')).toBeVisible();
  await expect(zosia.getByText("Zgłoszenia, moderacja i odwołania")).toBeVisible();
  expect(errors).toEqual([]);
});
