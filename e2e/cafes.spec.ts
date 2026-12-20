// Café accounts and discounts, the weekly challenge, search and notifications.
import { expect, test, type Page } from "@playwright/test";
import { fromGallery, person, publish, rename, signUp, sql, value } from "./helpers";

test.describe.configure({ mode: "serial" });

let owner: Page;
let ola: Page;
let kuba: Page;
let cafeId: string;
let postId: string;

test("a café owner adds a café with a Crema Club discount", async ({ browser }, info) => {
  owner = (await person(browser, info)).page;
  await signUp(owner, "owner@test.local");
  await rename(owner, "kafo.owner");
  await owner.getByRole("button", { name: "Edit profile" }).click();
  await owner.getByLabel("This is a café account").check();
  await owner.getByRole("button", { name: "Save changes" }).click();

  const form = owner.locator('form:has-text("Your café")');
  await form.locator('input[maxlength="60"]').first().fill("Ziarenko");
  await form.locator("textarea").fill("Tiny specialty bar by the river.");
  await form.locator("input[inputmode=decimal]").nth(0).fill("50.0550");
  await form.locator("input[inputmode=decimal]").nth(1).fill("19.9400");
  await form.locator("input[type=number]").fill("15");
  await form.locator('input[maxlength="120"]').fill("On all milk drinks before 11:00");
  await form.locator("input[type=date]").fill("2027-01-31");
  await owner.getByRole("button", { name: "Save café" }).click();
  await expect.poll(() => value("select count(*)::int from public.cafes where name = 'Ziarenko'")).toBe(1);
  cafeId = await value<string>("select id from public.cafes where name = 'Ziarenko'");
  expect(await value("select discount_pct || ' / ' || discount_note from public.cafes where id = $1", [cafeId])).toBe(
    "15 / On all milk drinks before 11:00",
  );
});

test("ola joins the weekly challenge with a post at the café", async ({ browser }, info) => {
  ola = (await person(browser, info)).page;
  await signUp(ola, "ola@test.local");
  await rename(ola, "ola.pours");
  await ola.goto("/challenge");
  await expect(ola.locator('h2:has-text("Rosetta week")')).toBeVisible();
  await ola.getByText("Join the challenge").click();
  await ola.waitForURL("**/camera");
  await fromGallery(ola, "cup.jpg");
  await expect(ola.getByLabel(/Enter this week/)).toBeChecked();
  await publish(ola, { title: "Rosetta number seven", beans: "Cortado blend", roaster: "Hayb", cafe: "Ziarenko" });
  await expect(ola.locator("section").first().getByRole("link", { name: /Weekly challenge/ })).toBeVisible();
  postId = await value<string>("select id from public.posts where title = 'Rosetta number seven'");
});

test("kuba likes, comments, follows, finds things by search and opens the discount", async ({ browser }, info) => {
  kuba = (await person(browser, info)).page;
  await signUp(kuba, "kuba@test.local");
  await rename(kuba, "kuba.v60");
  await kuba.goto(`/p/${postId}`);
  await expect(kuba.locator('h2:has-text("Rosetta number seven")')).toBeVisible();
  const like = kuba.getByRole("button", { name: "Like" });
  for (let i = 0; i < 3; i++) {
    await like.click(); // like, unlike, like again: still one notification
    await expect(like).toHaveAttribute("aria-pressed", i % 2 === 0 ? "true" : "false");
  }
  await kuba.getByRole("button", { name: "Comments" }).click();
  await kuba.getByPlaceholder("Add a comment").fill("Seven layers, wow");
  await kuba.locator('form button:has-text("Post")').click();
  await expect(kuba.getByRole("dialog").getByText("Seven layers, wow")).toBeVisible();
  await kuba.keyboard.press("Escape");

  await kuba.goto("/search");
  await kuba.locator("input[type=search]").fill("ola.p");
  await kuba.getByRole("link", { name: /@ola\.pours/ }).click();
  await kuba.waitForURL("**/u/ola.pours");
  await kuba.getByRole("button", { name: "Follow" }).click();
  await expect(kuba.getByRole("button", { name: "Following" })).toBeVisible();

  await kuba.goto("/search");
  await kuba.locator("input[type=search]").fill("zIaRen");
  await kuba.getByRole("tab", { name: /Cafés/ }).click();
  await expect(kuba.getByRole("link", { name: /Ziarenko/ })).toBeVisible();
  await kuba.locator("input[type=search]").fill("cortado");
  await kuba.getByRole("tab", { name: /Posts/ }).click();
  await expect(kuba.locator(`a[href="/p/${postId}"]`)).toHaveCount(1);

  await kuba.goto(`/cafe/${cafeId}`);
  await expect(kuba.getByText("−15%")).toBeVisible();
  await expect(kuba.getByText("On all milk drinks before 11:00")).toBeVisible();
  await expect(kuba.locator(`a[href="/p/${postId}"]`)).toHaveCount(1);
  await kuba.getByText("Show at the counter").click();
  await expect(kuba.getByRole("dialog").getByText("@kuba.v60")).toBeVisible();
  await kuba.keyboard.press("Escape");

  await kuba.goto("/map");
  await kuba.getByRole("button", { name: "List" }).click();
  await kuba.getByText("Ziarenko").first().click();
  await kuba.getByPlaceholder("Write a review").fill("Lovely little bar.");
  await kuba.locator('form button:has-text("Post")').click();
  await expect(kuba.getByText("Lovely little bar.")).toBeVisible();
});

test("notifications arrive once and the badge clears after reading", async () => {
  await ola.goto("/");
  await expect(ola.locator('a[href="/notifications"]').first()).toHaveAttribute("aria-label", "Notifications (3)");
  await ola.goto("/notifications");
  const items = ola.locator("main li");
  await expect(items).toHaveCount(3);
  await expect(items.filter({ hasText: "kuba.v60 started following you" })).toHaveCount(1);
  await expect(items.filter({ hasText: "kuba.v60 commented: Seven layers, wow" })).toHaveCount(1);
  await expect(items.filter({ hasText: "kuba.v60 liked your post" })).toHaveCount(1);
  await ola.reload();
  await expect(ola.locator('header a[href="/notifications"]')).toHaveAttribute("aria-label", "Notifications");

  await owner.goto("/notifications");
  await expect(owner.locator("main li").filter({ hasText: "kuba.v60 reviewed Ziarenko: Lovely little bar." })).toHaveCount(1);
});

test("challenge ranking, closed challenges, and a moderator creating the next one", async () => {
  await ola.goto("/challenge");
  await expect(ola.locator('a[href^="/p/"]').first()).toContainText("♥ 1");

  await sql("update public.challenges set starts_at = now() - interval '2 days', ends_at = now() - interval '1 minute'");
  await ola.goto("/challenge");
  await expect(ola.getByText("There's no challenge running right now.")).toBeVisible();
  await sql("update public.challenges set ends_at = now() + interval '6 days'");

  await sql("update public.profiles set is_moderator = true where username = 'kafo.owner'");
  await owner.goto("/moderation");
  await owner.locator('input[maxlength="80"]').nth(0).fill("Tulip week");
  await owner.locator('input[maxlength="80"]').nth(1).fill("Tydzień tulipana");
  await owner.locator("input[type=datetime-local]").nth(0).fill("2027-01-04T08:00");
  await owner.locator("input[type=datetime-local]").nth(1).fill("2027-01-11T08:00");
  await owner.getByRole("button", { name: "Create challenge" }).click();
  await expect.poll(() => value("select count(*)::int from public.challenges where title_en = 'Tulip week'")).toBe(1);
});
