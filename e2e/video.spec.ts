// Videos are converted in the browser before upload: H.264 at most 1280 px on the long side,
// AAC sound, and the index at the front of the file so playback starts before the download ends.
import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { ALL_FORMATS, BufferSource, Input } from "mediabunny";
import { fixture, fromGallery, person, publish, signUp, value } from "./helpers";

const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";

/** The top-level boxes of an MP4 file, in order. */
function topLevelBoxes(file: Buffer) {
  const names: string[] = [];
  for (let at = 0; at + 8 <= file.length; ) {
    let size = file.readUInt32BE(at);
    names.push(file.toString("latin1", at + 4, at + 8));
    if (size === 1) size = Number(file.readBigUInt64BE(at + 8));
    else if (size === 0) size = file.length - at;
    at += size;
  }
  return names;
}

test("a tall phone video becomes a small fast-start MP4 before upload", async ({ browser }, info) => {
  const original = fixture("portrait.mp4"); // 1080×1920, H.264 + AAC, index at the end
  expect(topLevelBoxes(fs.readFileSync(original)).slice(-1)).toEqual(["moov"]);

  const { page, errors } = await person(browser, info);
  await signUp(page, "vera@test.local");
  await fromGallery(page, "portrait.mp4");
  await publish(page, { title: "Tall pour-over clip", beans: "Colombia Huila", method: "v60" });

  const path = await value<string>("select media_path from public.posts where title = 'Tall pour-over clip'");
  expect(path).toMatch(/\.mp4$/);
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/public/media/${path}`);
  expect(res.ok).toBe(true);
  expect(res.headers.get("content-type")).toBe("video/mp4");
  const file = Buffer.from(await res.arrayBuffer());

  const boxes = topLevelBoxes(file);
  expect(boxes).toContain("moov");
  expect(boxes.indexOf("moov")).toBeLessThan(boxes.indexOf("mdat"));

  const input = new Input({ formats: ALL_FORMATS, source: new BufferSource(file) });
  const video = await input.getPrimaryVideoTrack();
  const audio = await input.getPrimaryAudioTrack();
  expect(await video?.getCodec()).toBe("avc");
  expect([await video?.getDisplayWidth(), await video?.getDisplayHeight()]).toEqual([720, 1280]);
  expect(await audio?.getCodec()).toBe("aac");
  expect(await input.computeDuration()).toBeCloseTo(3, 0);
  expect(file.length).toBeLessThan(fs.statSync(original).size * 1.1);
  input.dispose();

  const first = page.locator("section").first();
  await expect(first.locator("video")).toHaveCount(1);
  await expect(first.getByText("Video · 0:03")).toBeVisible();
  expect(errors).toEqual([]);
});
