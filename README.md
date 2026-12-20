# Cupshot

A social app for coffee lovers, built as an installable web app (PWA): a vertical photo and video feed, a latte art camera, and a café map with reviews. English and Polish.

## Status

Beta, ready to go live. Without any keys the app runs as a demo in your browser: sign up or tap "Try the demo account" on the sign-in screen, then post from the camera or gallery, like, comment, save, follow and review cafés. Demo accounts and posts stay in that browser. Add Supabase keys to turn on real accounts and shared data. To put it on the internet, follow [DEPLOY.md](DEPLOY.md).

| Screen | What it does |
| --- | --- |
| Feed | Full-screen vertical feed of photos and videos with Following and For you tabs, likes, saves, comments, coffee details and community averages for the beans |
| Map | Google map, or a drawn map of Kraków without a key, with photo pins, a café carousel, opening hours, discounts, verified badges and reviews |
| Explore | Search for people, cafés and posts; before you type: your topics, the weekly challenge, cafés near you, people to follow and popular posts |
| Camera | Latte art and Coffee & places modes, circle or grid guide, spirit level, filters, flash, front and back camera, gallery import with cropping |
| New post | Caption, coffee details (beans, roaster, method, roast, origin), brew data, bean rating, café, weekly challenge; videos are converted to small MP4 files while you type |
| Profile | Day streak and a month of cups, your posts and bean reviews, edit profile, café account and verification |
| Notifications | Likes, comments, follows, reviews and café discounts, grouped into new, today and this week |
| Saved | Bookmarked posts, filtered by photos, videos and bean reviews |
| Challenge | The weekly challenge, a podium of the most-liked entries, every entry and past weeks |
| Welcome | Pick coffee topics and follow people after signing up |
| Settings | Light, dark or automatic theme, language, account, phone notifications, blocked people, who can comment, download my data, delete account, photo credits, privacy policy and terms |

Language switches between EN and PL and defaults to the browser's language.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

To try installing it as an app, use a production build (the service worker only registers there):

```bash
npm run build && npm start
```

The camera needs HTTPS or `localhost`.

## Stack

Next.js (App Router) with TypeScript and Tailwind CSS. The web app manifest is `src/app/manifest.ts` and the service worker is `public/sw.js`. Texts for both languages live in `src/lib/i18n.tsx`. `src/lib/api.ts` picks the backend: `src/lib/api-live.ts` talks to Supabase, and without keys `src/lib/demo/` answers the same calls from the browser's storage, with sample people, posts and cafés in `src/lib/demo/seed.ts`. The sample photos are from Flickr under CC BY 2.0; they are credited on the Photo credits screen (`/credits`) and in `public/sample/CREDITS.md`.

Videos are converted in the browser before upload with [Mediabunny](https://mediabunny.dev) (`src/lib/video.ts`): H.264 at most 1280 px on the long side and about 2.5 Mb/s, 30 frames a second at most, AAC sound, and the index at the front of the file so playback starts before the download ends. A 19 MB phone clip becomes about 3 MB. Browsers that can't encode AAC load `@mediabunny/aac-encoder` (FFmpeg's AAC encoder in WebAssembly, LGPL) only when needed. If a phone can't convert a video, the original is uploaded when it's under 50 MB.

## Google Maps

The Map tab uses Google Maps when a key is set, and a simple placeholder map otherwise.

1. In Google Cloud, enable **Maps JavaScript API** and create an API key. Restrict it to your site addresses (HTTP referrers) so it can't be used elsewhere.
2. Copy `.env.example` to `.env.local` and paste the key after `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=`.
3. Restart `npm run dev`.

Never commit `.env.local`. It is ignored by git.

## Backend (Supabase)

Everything the backend needs is in `supabase/`: the database tables, access rules, spam limits and storage bucket are in `supabase/migrations/`, and sample cafés are in `supabase/seed.sql`.

What it covers:

- **Accounts:** email and password, or Google. A profile (username, name, bio, photo) is created on sign-up. Any profile can switch to a café account and add its café to the map.
- **Posts:** photos from the camera or gallery (resized to 1440 px with a 480 px thumbnail before upload) and videos up to 60 seconds, converted in the browser to small MP4 files that start playing right away (see Stack), with a thumbnail from the first frame.
- **Feed, likes, comments, saves, follows, café reviews** (one review per person per café).
- **Safety:** report posts and profiles, block people (you stop seeing each other's posts, comments and reviews), automatic hiding after 3 reports from different people, a moderator page for open reports, and spam limits (10 posts an hour, 30 comments per 10 minutes, 10 reviews an hour, 20 reports an hour).
- **Automatic photo checks:** each new post's picture (a photo, or a video's first frame) goes to Google Cloud Vision through the `moderate` Edge Function (`supabase/functions/moderate`). Likely nudity or violence is hidden at once and the author is told the automatic check did it; racy pictures and pictures where nothing looks like coffee stay up and wait on the moderation page, which shows the picture (blurred until tapped when it may be nudity or violence) and what Vision found. Moderators keep or hide; if the check can't run, the post stays up. Set up in [DEPLOY.md](DEPLOY.md), step 7.
- **Access rules:** people can only change their own things. Hidden flags, moderator status and ownership can't be changed from the app.

Extras:

- **Notifications** for likes, comments, follows and reviews of your café, with an unread badge on the bell. Blocked people never notify you, and liking or following again doesn't repeat a notification.
- **Phone notifications** (Web Push), turned on per device in Settings: likes, comments and follows; discounts from cafés you follow (off until you turn them on); and a daily reminder at the hour you pick, in your own time zone, only on days you haven't posted, with your streak. They arrive in your language even when the app is closed. The database hands each one to the `push` Edge Function (`supabase/functions/push`), which encrypts it for each phone (RFC 8291) and signs it with the app's VAPID key; phones the push service no longer knows are removed. On iPhone and iPad they work after Add to Home Screen. Set up in [DEPLOY.md](DEPLOY.md), step 7.
- **Search** for people, cafés (name, district, city) and posts (title, drink, place).
- **Café page** with description, reviews, posts tagged at the café, and the Cupshot discount: percentage, details and end date, plus a "show at the counter" screen with the member's username and today's date.
- **Café verification:** the owner sends the café's tax ID (NIP; the app and the database check its checksum) and optionally a website, phone and note. Moderators see the requests on the moderation page with links to the VAT White List and the REGON search, then approve or reject with a reason; the owner gets a notification either way. Verified cafés get a badge on the café page, map and search, and only verified cafés show their discount. Renaming a café removes the badge until it's checked again. Owners can't verify themselves, and moderators can't decide on their own café.
- **Weekly challenge:** moderators create one from the moderation page; people join from the challenge page or tick it on New post, and entries are ranked by likes. Entries close when the challenge ends.

Coffee, privacy and EU basics:

- **Coffee details** on posts (beans, roaster, origin, roast, method) with optional brew data (dose, yield, time, water temperature) and a bean rating. Each post with beans shows **community averages** for the same beans and roaster.
- **Onboarding:** after signing up, people pick at least 2 coffee topics and can follow suggested people who share them.
- **Who can comment:** everyone, people I follow, or nobody. The database enforces it.
- **Download my data** (a JSON file) and **delete account** (removes the person's files, profile, posts, comments, reviews and café).
- **Privacy policy and terms** in EN and PL, and a required 16+ and terms checkbox on sign-up.
- **Moderation notices:** when content is hidden, its author is told why; when moderators decide on a report, the people who reported it are told the outcome (EU Digital Services Act).

### Set it up

These steps are for trying the backend from your computer. For the public launch (Vercel, email sender, Google sign-in, Maps key, legal pages), follow [DEPLOY.md](DEPLOY.md).

1. Create a free project at [supabase.com](https://supabase.com).
2. Create the tables. Either paste each file in `supabase/migrations/` into the SQL editor and run them in filename order (oldest first), or run `npx supabase link` then `npx supabase db push`. Optionally run `supabase/seed.sql` for three sample cafés in Kraków.
3. In **Project Settings > API keys**, copy the project URL and the publishable key into `.env.local` (see `.env.example`).
4. In **Authentication > URL configuration**, set the site URL to `http://localhost:3000` for now (and add your real address when you deploy).
5. For Google sign-in, turn on **Authentication > Sign In / Providers > Google** and add a Google OAuth client ID and secret.
6. Restart `npm run dev`.
7. To make yourself a moderator, run in the SQL editor: `update public.profiles set is_moderator = true where username = 'your.username';`

### Run Supabase on your computer instead

With Docker installed: `npx supabase start` starts a local Supabase with the tables and sample cafés already in place, and prints the URL and publishable key to put in `.env.local`.

For phone notifications and photo checks on your computer, run `node scripts/function-keys.mjs --local` before `npx supabase start`. It writes the local functions' settings to `supabase/functions/.env` (ignored by git) and prints the `NEXT_PUBLIC_VAPID_PUBLIC_KEY` line for `.env.local`. Notifications need a production build (`npm run build && npm start`), because the service worker only runs there. Locally, photo checks go to the tests' stand-in for Google; to try the real Cloud Vision, put your key in `GOOGLE_VISION_API_KEY` and remove the `VISION_API_URL` line.

## Tests

GitHub runs these on every pull request and on every push to `main` (see [`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

- **Lint and types:** `npm run lint` and `npm run typecheck`.
- **Demo mode:** a build without Supabase keys, checked with Playwright: every screen opens without errors signed out and in the demo account, the feed keeps loading, and signing up, onboarding, posting from the gallery, likes and comments, language and theme, and the offline bar work.
- **End to end:** a build pointed at a local Supabase, checked by test people who sign up, post photos and videos, like, comment, follow, block, report, review cafés, join the weekly challenge, use discounts, moderate, post offline, turn on phone notifications, download their data and delete their account. The tests also check the database to see that the app saved the right thing. For notifications, the test stands in for the phone and its push service, decrypts what the `push` function sends and checks its signature. For photo checks, it stands in for Cloud Vision and checks what the `moderate` function sends and does with each answer.

To run them on your computer (needs Docker for Supabase):

```bash
npx playwright install chromium   # once

# demo mode
npm run build
npm run test:sample

# end to end
export $(node scripts/function-keys.mjs --local)   # settings for the local functions, kept between runs
npx supabase start
npx supabase db reset             # the tests need a fresh database each run
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key from npx supabase status>
npm run build
npm run test:e2e
```

Both start the app on port 3000 themselves, or use the one already running there. The tests live in [`e2e/`](e2e).
