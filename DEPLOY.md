# Going live

This guide takes Crema Club from your computer to a public address with real accounts. Plan for about an hour. You'll need accounts at Supabase, Vercel and Google Cloud, plus an email sending service and a domain for sending email.

Keys and passwords go only into Vercel's environment settings, Supabase's secrets and your own `.env.local`. Never commit them, and never paste them into a chat or an issue.

## 1. Create the Supabase project

1. At [supabase.com](https://supabase.com), create a new project. Pick the **Central EU (Frankfurt)** region so the data stays in the EU, as the privacy policy says. Save the database password in a password manager.
2. Create the tables. In **SQL Editor**, open a new query, paste each file and run it, in this order:
   1. `supabase/migrations/20261220120000_init.sql`
   2. `supabase/migrations/20261220140000_extras.sql`
   3. `supabase/migrations/20261220150000_brew_settings_privacy.sql`
   4. `supabase/migrations/20261220160000_cafe_verification.sql`
   5. `supabase/migrations/20261220170000_push_notifications.sql` (it turns on the pg_net and pg_cron extensions, which every Supabase project has)
   6. `supabase/migrations/20261220180000_photo_checks.sql`

   Or with the command line: `npx supabase login`, then `npx supabase link --project-ref <your-project-ref>`, then `npx supabase db push`.

   Don't run `supabase/seed.sql` on the live project unless you want its three sample cafés in Kraków and the sample challenge. Never run `supabase/seed-local.sql` there: its settings are only for the Supabase on your computer.
3. In **Project Settings > API Keys**, copy the project URL and the **publishable** key (it starts with `sb_publishable_`). The secret key never goes into the app.
4. On the Free plan, a project is paused after 7 days without activity, and it has no daily backups. For a public launch, the Pro plan avoids pausing and adds daily backups. Note how many days backups are kept; the privacy policy needs that number (step 8).

## 2. Set up an email sender

Supabase's built-in email only reaches the members of your Supabase team, two messages an hour, so new people would never get their confirmation email. Use your own sender:

1. Create an account with an email service. [Resend](https://resend.com) is simple; Postmark, Brevo and Amazon SES work too.
2. Add your domain there and add the DNS records it shows, so it can send as your domain.
3. Create an API key for sending.
4. In Supabase, open **Authentication > Emails > SMTP Settings** and turn on custom SMTP. For Resend:
   - Host: `smtp.resend.com`
   - Port: `465`
   - Username: `resend`
   - Password: the Resend API key
   - Sender email: an address at your domain, such as `hello@your-domain.pl`
   - Sender name: `Crema Club`
5. Turning this on raises the limit to 30 emails an hour. Change it in **Authentication > Rate Limits** if you need more.
6. Optional: translate the emails in **Authentication > Emails > Templates** (for example, the confirmation email into Polish).

## 3. Put the app on Vercel

1. At [vercel.com](https://vercel.com), choose **Add New > Project** and import `wheelbarrower-cloud/COFFFEEEEEE`. Vercel detects Next.js; keep the default build settings.
2. Under **Environment Variables**, add these for Production and Preview:
   - `NEXT_PUBLIC_SUPABASE_URL`: the project URL from step 1
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the publishable key from step 1
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: the key from step 6 (you can add it later)
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: the public key from step 7 (you can add it later)
3. Deploy. You get an address like `https://crema-club.vercel.app`. To use your own domain, add it in **Settings > Domains**.
4. These values are built into the app, so after changing any of them, redeploy (**Deployments > ⋯ > Redeploy**).

## 4. Tell Supabase where the app lives

In Supabase, open **Authentication > URL Configuration**:

- **Site URL:** your live address, such as `https://crema-club.vercel.app` or your own domain.
- **Redirect URLs:** add `https://<your-address>/**`. Keep `http://localhost:3000/**` if you also run the app on your computer.

Sign-up confirmation links and Google sign-in only return to addresses on this list.

## 5. Turn on Google sign-in

1. In [Google Cloud console](https://console.cloud.google.com), create a project called Crema Club.
2. Open **Google Auth Platform**:
   - **Branding:** app name, support email, logo, and links to `https://<your-address>/privacy` and `https://<your-address>/terms`. Add your domain under authorised domains.
   - **Audience:** choose External. While the app is in testing, only the test users you list can sign in; publish it when you launch.
   - **Data Access:** keep the default email and profile scopes and add `openid`.
   - **Clients:** create a client of type **Web application**.
     - Authorised JavaScript origins: `https://<your-address>` (and `http://localhost:3000` while testing).
     - Authorised redirect URIs: the callback URL shown on Supabase's Google provider page. It looks like `https://<your-project-ref>.supabase.co/auth/v1/callback`.
3. Copy the client ID and client secret into Supabase at **Authentication > Sign In / Providers > Google**, turn it on and save.

## 6. Create the Google Maps key

1. In the same Google Cloud project, open **APIs & Services > Library** and enable **Maps JavaScript API**. Google asks for a billing account. Map loads come with a monthly free allowance (see Google's pricing page); set a budget alert in **Billing** so there are no surprises.
2. In **APIs & Services > Credentials**, create an API key and edit it:
   - Application restrictions: **Websites**, with `https://<your-address>/*` (and `http://localhost:3000/*` for your computer).
   - API restrictions: **Maps JavaScript API** only.
3. Put the key in Vercel as `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` and redeploy. Without a key, the Map tab shows the placeholder map.

## 7. Turn on phone notifications and photo checks

Two background jobs run as Supabase Edge Functions, and the database starts them:

- `push` sends phone notifications: likes, comments, follows, discounts from cafés people follow (only for those who turn them on, because they count as marketing) and a daily reminder. This works in Chrome, Edge and Firefox on Android and computers, and on iPhone and iPad (iOS 16.4 or later) after **Add to Home Screen**.
- `moderate` checks the picture of every new post (a photo, or a video's first frame) with Google Cloud Vision. When nudity or violence is likely, the post is hidden at once and its author is told that the automatic check did it. When a picture may be racy or nothing in it looks like coffee, the post stays up and waits on the moderation page. A moderator has the last word either way. If the check can't run, the post stays up.

Until you finish these steps, the Notifications section stays hidden in Settings and posts aren't checked; everything else works.

1. In the project folder on your computer, run `node scripts/function-keys.mjs`. It makes the notification keys and a secret that only the database and the functions share, and prints steps 2, 4, 5 and 6 with your values filled in. Keep the output to yourself: whoever has the private key can send notifications as Crema Club. Keep the same keys for good, too: with new keys, everyone has to turn notifications on again.
2. In Vercel, add `NEXT_PUBLIC_VAPID_PUBLIC_KEY` with the public key, then redeploy.
3. Make the Cloud Vision key, in the Google Cloud project from step 5:
   1. **APIs & Services > Library**: enable **Cloud Vision API**.
   2. **APIs & Services > Credentials**: create an API key. Under API restrictions choose **Cloud Vision API** only. Leave application restrictions at None: the key stays on Supabase's servers, never in the app.
   3. Each check counts as one label detection (SafeSearch comes free with it). The first 1,000 a month are free, then it's about $1.50 per 1,000 posts; see the [Cloud Vision pricing](https://cloud.google.com/vision/pricing). The budget alert from step 6 covers it.
   4. Google processes the pictures in memory, doesn't store them and doesn't use them to train its models ([Vision data usage](https://docs.cloud.google.com/vision/docs/data-usage)). The function uses Google's EU endpoint.
4. Give the functions their secrets, with an email address push services can contact you at:

   ```bash
   npx supabase secrets set FUNCTION_SECRET=… VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:hello@your-domain.pl GOOGLE_VISION_API_KEY=…
   ```

   Or add them on the [Edge Function Secrets page](https://supabase.com/dashboard/project/_/functions/secrets).
5. Deploy the functions (after `npx supabase login` and `npx supabase link` from step 1):

   ```bash
   npx supabase functions deploy push --no-verify-jwt
   npx supabase functions deploy moderate --no-verify-jwt
   ```

   They don't take sign-in tokens; they only accept calls that carry the shared secret, which only your database has.
6. Tell the database where the functions are. In **SQL Editor**, with your project ref and the same secret:

   ```sql
   select vault.create_secret('https://<your-project-ref>.supabase.co', 'project_url');
   select vault.create_secret('<the secret>', 'function_secret');
   ```
7. Check it:
   - Notifications: on your phone, turn on **Settings > Notifications on this device**, then follow yourself from a second account.
   - Photo checks: post a photo of something that isn't coffee. It should appear on the moderation page as **Automatic check · Not about coffee**; choose **Keep** or **Hide**.
   - If something doesn't arrive, look at **Edge Functions > push** or **moderate > Logs**, and run `select status_code, content from net._http_response order by created desc limit 5;` in SQL Editor.

The daily reminder job runs every hour, on the hour, and reaches the people whose chosen hour it is on their own clock. Migration 5 schedules it with pg_cron; you can see it under **Integrations > Cron**.

## 8. Finish the legal pages

The privacy policy (`/privacy`) and terms of use (`/terms`) are written in English and Polish for a small app run from Poland. They are a starting template, not legal advice. Have them checked before launch, especially if you run Crema Club as a business.

1. Open `src/lib/legal.ts` and replace everything in square brackets in `LEGAL`: your name or company, address, contact email, the Supabase region, your email service and the backup and log retention days. Change `updated` to the date you publish.
2. The contact email is also where people send appeals, data requests and reports of illegal content (the Digital Services Act requires a point of contact), so use an inbox you read.
3. Accept the data processing terms of your providers: [Supabase DPA](https://supabase.com/legal/dpa), [Vercel DPA](https://vercel.com/legal/dpa), and Google's Maps Platform data processing terms in the Cloud console.
4. The Map tab loads Google Maps as soon as it opens. Some EU data protection authorities expect people to agree before a third-party map loads. If you want to be strict, the map can be switched to load only after a tap.

## 9. Make yourself a moderator

Sign up on the live site, then run this in Supabase's **SQL Editor** with your username:

```sql
update public.profiles set is_moderator = true where username = 'your.username';
```

The moderation page then appears on your profile. Café verification requests, reports, the photo check's findings, hidden content and the weekly challenge are managed there. To verify a café, look its tax ID up in the [VAT White List](https://wykazpodatnikowvat.mf.gov.pl/) or the REGON search (both linked on each request) and check that the name and address match the café. Small cafés that don't pay VAT only show up in REGON.

## 10. Check it works

On the live address, on your phone:

1. Create an account with email. The confirmation email should arrive from your own address.
2. Pick topics on the welcome screen and follow someone.
3. Post a photo from the camera, and one from the gallery with coffee details.
4. Open the Map tab and check the Google map with café pins.
5. Sign in with Google in a private window.
6. Install the app: **Share > Add to Home Screen** on iPhone, or **Install app** in Chrome on Android.
7. In the installed app, turn on **Settings > Notifications on this device**. Make a second test account, follow your first account from it, and check that the notification arrives.
8. Download the second account's data and delete it in **Settings**.
