#!/usr/bin/env node
// Makes the keys for Crema Club's background functions: "push" (phone notifications) and
// "moderate" (automatic photo checks), and the secret the database sends them.
//
//   node scripts/function-keys.mjs            prints keys and the setup steps for your live project
//   node scripts/function-keys.mjs --local    writes supabase/functions/.env for the local Supabase, or keeps
//                                             the keys already there (add --github-env in CI to pass the public key on)
import { randomBytes, webcrypto } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const { subtle } = webcrypto;
const LOCAL_ENV = "supabase/functions/.env";
const args = process.argv.slice(2);

async function newKeys() {
  const pair = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return {
    publicKey: Buffer.from(await subtle.exportKey("raw", pair.publicKey)).toString("base64url"),
    privateKey: (await subtle.exportKey("jwk", pair.privateKey)).d,
  };
}

function localKeys() {
  if (!existsSync(LOCAL_ENV)) return null;
  const env = Object.fromEntries(
    readFileSync(LOCAL_ENV, "utf8")
      .split("\n")
      .map((l) => l.split(/=(.*)/s, 2))
      .filter(([k, v]) => k && v),
  );
  return env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY ? { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY } : null;
}

const local = args.includes("--local");
const kept = local ? localKeys() : null;
const { publicKey, privateKey } = kept ?? (await newKeys());

if (local) {
  // FUNCTION_SECRET matches the local Vault secret created by supabase/seed-local.sql
  const lines = [
    "FUNCTION_SECRET=local-function-secret",
    `VAPID_PUBLIC_KEY=${publicKey}`,
    `VAPID_PRIVATE_KEY=${privateKey}`,
    "VAPID_SUBJECT=mailto:dev@localhost.test",
    // the tests' stand-ins for the push service and for Google Cloud Vision run on your computer
    "PUSH_EXTRA_HOSTS=host.docker.internal",
    "GOOGLE_VISION_API_KEY=local-vision-key",
    "VISION_API_URL=http://host.docker.internal:54390/v1/images:annotate",
  ];
  writeFileSync(LOCAL_ENV, lines.join("\n") + "\n");
  if (args.includes("--github-env") && process.env.GITHUB_ENV) {
    appendFileSync(process.env.GITHUB_ENV, `NEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}\n`);
  }
  console.error(`Wrote ${LOCAL_ENV}. If Supabase is running, restart it (npx supabase stop && npx supabase start) to load it.`);
  // the one line on standard output, so you can: export $(node scripts/function-keys.mjs --local)
  console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}`);
} else {
  const secret = randomBytes(24).toString("base64url");
  console.log(`Keys for Crema Club's background functions (DEPLOY.md, step 7). Keep the private key and the secret
out of chat and out of git. Keep the notification keys for good: with new keys, everyone has to turn
notifications on again.

1. Vercel > Settings > Environment Variables, then redeploy:
   NEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}

2. Function secrets (replace the email with yours, and add your Cloud Vision key, or leave it out
   to skip the photo checks for now):
   npx supabase secrets set FUNCTION_SECRET=${secret} VAPID_PUBLIC_KEY=${publicKey} VAPID_PRIVATE_KEY=${privateKey} VAPID_SUBJECT=mailto:you@example.com GOOGLE_VISION_API_KEY=<your Cloud Vision key>

3. Deploy the functions:
   npx supabase functions deploy push --no-verify-jwt
   npx supabase functions deploy moderate --no-verify-jwt

4. Supabase SQL Editor (replace <project-ref>):
   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
   select vault.create_secret('${secret}', 'function_secret');
`);
}
