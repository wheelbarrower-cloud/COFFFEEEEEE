// Automatic photo checks: every new post's picture goes to Google Cloud Vision (here a stand-in the
// test controls). Likely nudity or violence is hidden at once; racy or non-coffee pictures wait for
// a moderator; a failed check leaves the post up. Moderators see the findings and decide.
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import { expect, test, type Page } from "@playwright/test";
import { asSignedIn, fromGallery, person, publish, rename, signUp, sql, SUPABASE_KEY, SUPABASE_URL, value } from "./helpers";

test.describe.configure({ mode: "serial" });

// Where the local "moderate" function sends its requests (VISION_API_URL in supabase/functions/.env)
const VISION_PORT = 54390;

type Likelihood = "VERY_UNLIKELY" | "UNLIKELY" | "POSSIBLE" | "LIKELY" | "VERY_LIKELY";
type Answer = { status?: number; safe?: Partial<Record<"adult" | "violence" | "racy", Likelihood>>; labels?: string[] };
type VisionRequest = { requests: { image: { content: string }; features: { type: string; maxResults?: number }[] }[] };
type Call = { path: string; headers: IncomingHttpHeaders; body: VisionRequest };

const COFFEE: Answer = { labels: ["Coffee cup", "Latte", "Tableware", "Drink"] };
const calls: Call[] = [];
let answer: Answer = COFFEE;
let server: Server;

let nina: Page; // posts
let otto: Page; // moderator

test.beforeAll(async () => {
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      calls.push({ path: req.url ?? "", headers: req.headers, body: JSON.parse(Buffer.concat(chunks).toString() || "{}") as VisionRequest });
      const a = answer;
      res.setHeader("Content-Type", "application/json");
      if (a.status) return res.writeHead(a.status).end(JSON.stringify({ error: { code: a.status, message: "The service is currently unavailable." } }));
      const safeSearchAnnotation = { adult: "VERY_UNLIKELY", spoof: "VERY_UNLIKELY", medical: "VERY_UNLIKELY", violence: "VERY_UNLIKELY", racy: "VERY_UNLIKELY", ...a.safe };
      const labelAnnotations = (a.labels ?? []).map((description, i) => ({ mid: `/m/${i}`, description, score: 0.95 - i * 0.05, topicality: 0.95 - i * 0.05 }));
      res.writeHead(200).end(JSON.stringify({ responses: [{ safeSearchAnnotation, labelAnnotations }] }));
    });
  });
  // The Edge Function runs in Docker and reaches this computer as host.docker.internal
  await new Promise<void>((resolve) => server.listen(VISION_PORT, "0.0.0.0", resolve));
});

test.afterAll(async () => {
  server?.closeAllConnections();
  await new Promise((resolve) => server?.close(resolve) ?? resolve(null));
});

/** Posts a picture while the stand-in gives `a`, and waits until the check has asked about it. */
async function post(page: Page, file: string, title: string, a: Answer) {
  answer = a;
  const before = calls.length;
  await fromGallery(page, file);
  await publish(page, { title, beans: "Ethiopia Guji", roaster: "Hayb" });
  await expect.poll(() => calls.length, { timeout: 30_000, message: "the photo check ran" }).toBeGreaterThan(before);
  return { id: await value<string>("select id from posts where title = $1", [title]), call: calls[before] };
}

/** The picture the check was sent must be the post's cover (the small copy for photos, the first frame for videos). */
async function sentTheCover(id: string, call: Call) {
  expect(call.path).toBe("/v1/images:annotate");
  expect(call.headers["x-goog-api-key"]).toBe("local-vision-key");
  const [request] = call.body.requests;
  expect(request.features.map((f) => f.type).sort()).toEqual(["LABEL_DETECTION", "SAFE_SEARCH_DETECTION"]);
  const sent = Buffer.from(request.image.content, "base64");
  expect([...sent.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]); // a JPEG
  const thumb = await value<string>("select thumb_path from posts where id = $1", [id]);
  const stored = Buffer.from(await (await fetch(`${SUPABASE_URL}/storage/v1/object/public/media/${thumb}`)).arrayBuffer());
  expect(sent.equals(stored)).toBe(true);
}

const findings = (id: string) => sql("select reason, automatic, status, reporter_id from reports where target_id = $1", [id]);
const hidden = (id: string) => value<boolean>("select hidden from posts where id = $1", [id]);
const quietFor = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("a coffee photo passes the check and stays up", async ({ browser }, info) => {
  nina = (await person(browser, info)).page;
  await signUp(nina, "nina@test.local");
  await rename(nina, "nina.pours");
  const { id, call } = await post(nina, "cup.jpg", "Morning cortado", COFFEE);
  await sentTheCover(id, call);
  await quietFor(2000);
  expect(await findings(id)).toEqual([]);
  expect(await hidden(id)).toBe(false);
});

test("a video is checked by its cover frame", async () => {
  const { id, call } = await post(nina, "clip.mp4", "Pour-over bloom", COFFEE);
  await sentTheCover(id, call);
  await quietFor(2000);
  expect(await findings(id)).toEqual([]);
});

test("a photo that's likely nudity is hidden at once, and nina is told it was the automatic check", async () => {
  const { id } = await post(nina, "cup.jpg", "Evening flat white", { safe: { adult: "LIKELY", racy: "VERY_LIKELY" }, labels: ["Person"] });
  await expect.poll(() => hidden(id)).toBe(true);
  expect(await findings(id)).toEqual([{ reason: "nudity", automatic: true, status: "open", reporter_id: null }]);
  expect(await value("select body from notifications where post_id = $1 and type = 'hidden'", [id])).toBe("post:nudity:auto");

  // signed-out visitors can't see it
  const res = await fetch(`${SUPABASE_URL}/rest/v1/posts?id=eq.${id}&select=id`, { headers: { apikey: SUPABASE_KEY } });
  expect(await res.json()).toEqual([]);

  await nina.goto("/notifications");
  await expect(nina.getByText("Our automatic photo check hid your post. Reason: Nudity. A moderator will review it.")).toBeVisible();
  await expect(nina.getByText("Think it's a mistake? See how to appeal.")).toBeVisible();
});

test("a photo that doesn't look like coffee stays up and waits for a moderator", async () => {
  const { id } = await post(nina, "cup.jpg", "Parking lot", { labels: ["Car", "Vehicle", "Wheel"] });
  await expect.poll(() => findings(id)).toEqual([{ reason: "not_coffee", automatic: true, status: "open", reporter_id: null }]);
  expect(await value("select note from reports where target_id = $1", [id])).toBe(
    "Automatic check. SafeSearch: adult VERY_UNLIKELY, violence VERY_UNLIKELY, racy VERY_UNLIKELY. Labels: Car, Vehicle, Wheel.",
  );
  expect(await hidden(id)).toBe(false);
});

test("when the check can't run, the post stays up", async () => {
  const { id } = await post(nina, "cup.jpg", "Cappuccino on the go", { status: 503 });
  await quietFor(2000);
  expect(await findings(id)).toEqual([]);
  expect(await hidden(id)).toBe(false);
});

test("people can't file automatic findings or use the check's database functions", async () => {
  const id = await value<string>("select id from posts where title = 'Morning cortado'");
  const me = await value<string>("select id from profiles where username = 'nina.pours'");
  for (const body of [
    { reporter_id: null, automatic: true, target_type: "post", target_id: id, reason: "nudity" },
    { reporter_id: me, automatic: true, target_type: "post", target_id: id, reason: "nudity" },
  ]) {
    expect((await asSignedIn(nina, "reports", { method: "POST", body })).status).toBeGreaterThanOrEqual(400);
  }
  const flag = await asSignedIn(nina, "rpc/moderation_flag", { method: "POST", body: { post: id, reason: "nudity", hide: true, note: "x" } });
  expect(flag.status).toBeGreaterThanOrEqual(400);
  expect((await asSignedIn(nina, "rpc/moderation_target", { method: "POST", body: { post: id } })).status).toBeGreaterThanOrEqual(400);
  expect(await hidden(id)).toBe(false);
});

test("a moderator sees the findings with the picture, and has the last word", async ({ browser }, info) => {
  otto = (await person(browser, info)).page;
  await signUp(otto, "otto@test.local");
  await rename(otto, "otto.mod");
  await sql("update profiles set is_moderator = true where username = 'otto.mod'");
  await otto.goto("/moderation");

  // likely nudity: hidden, picture blurred until asked for
  const nude = otto.locator("li", { hasText: "Evening flat white" });
  await expect(nude.getByText(/^Automatic check · Nudity · /)).toBeVisible();
  await expect(nude.getByText("Hidden now")).toBeVisible();
  await expect(nude.getByText(/SafeSearch: adult LIKELY/)).toBeVisible();
  await expect(nude.getByRole("img", { name: "Reported picture" })).toHaveCount(0);
  await nude.getByRole("button", { name: "Show picture" }).click();
  await expect(nude.getByRole("img", { name: "Reported picture" })).toBeVisible();
  // it was fine after all
  await nude.getByRole("button", { name: "Keep" }).click();
  await expect(nude).toHaveCount(0);
  const flatWhite = await value<string>("select id from posts where title = 'Evening flat white'");
  expect(await hidden(flatWhite)).toBe(false);
  expect(await value("select status from reports where target_id = $1", [flatWhite])).toBe("dismissed");

  // not coffee: still up, picture shown; the moderator hides it
  const car = otto.locator("li", { hasText: "Parking lot" });
  await expect(car.getByText(/^Automatic check · Not about coffee · /)).toBeVisible();
  await expect(car.getByText("Still visible")).toBeVisible();
  await expect(car.getByRole("img", { name: "Reported picture" })).toBeVisible();
  await car.getByRole("button", { name: "Hide" }).click();
  await expect(car).toHaveCount(0);
  await expect(otto.getByText("No open reports.")).toBeVisible();
  const parking = await value<string>("select id from posts where title = 'Parking lot'");
  expect(await hidden(parking)).toBe(true);
  // nobody reported these, so only nina hears about the decision
  expect(await value("select count(*)::int from notifications where type = 'report' and post_id in ($1, $2)", [flatWhite, parking])).toBe(0);

  await nina.goto("/notifications");
  await expect(
    nina.getByText("A moderator hid your post after our automatic photo check flagged it. Reason: Not about coffee."),
  ).toBeVisible();
});
