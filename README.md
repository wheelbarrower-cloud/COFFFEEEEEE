# Crema Club

A social app for coffee lovers, built as an installable web app (PWA): a vertical photo and video feed, a latte art camera, and a café map with reviews. English and Polish.

## Status

First skeleton. Everything runs in the browser with sample data; there are no accounts or backend yet.

| Tab | What works now | Still to do |
| --- | --- | --- |
| Feed | Sample posts, like (tap or double-tap), save, comments | Real posts, video playback, uploads |
| Cafés | Placeholder map, café list with ratings, reviews you can add | Real map and location, café data |
| Camera | Live camera with a circle guide for latte art, square capture | Posting the photo to the feed |
| Profile | Placeholder profile and post grid | Accounts |

Language switches between EN and PL (top right) and defaults to the browser's language.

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

Next.js (App Router) with TypeScript and Tailwind CSS. The web app manifest is `src/app/manifest.ts` and the service worker is `public/sw.js`. Texts for both languages live in `src/lib/i18n.tsx`; sample content is in `src/lib/sample-data.ts`.
