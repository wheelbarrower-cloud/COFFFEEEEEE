# Going live

This guide takes Crema Club from your computer to a public address with real accounts. Plan for about an hour. You'll need accounts at Supabase, Vercel and Google Cloud, plus an email sending service and a domain for sending email.

Keys and passwords go only into Vercel's environment settings and your own `.env.local`. Never commit them, and never paste them into a chat or an issue.

## 1. Create the Supabase project

1. At [supabase.com](https://supabase.com), create a new project. Pick the **Central EU (Frankfurt)** region so the data stays in the EU, as the privacy policy says. Save the database password in a password manager.
2. Create the tables. In **SQL Editor**, open a new query, paste each file and run it, in this order:
   1. `supabase/migrations/20261220120000_init.sql`
   2. `supabase/migrations/20261220140000_extras.sql`
   3. `supabase/migrations/20261220150000_brew_settings_privacy.sql`
   4. `supabase/migrations/20261220160000_cafe_verification.sql`

   Or with the command line: `npx supabase login`, then `npx supabase link --project-ref <your-project-ref>`, then `npx supabase db push`.

   Don't run `supabase/seed.sql` on the live project unless you want its three sample cafés in Kraków and the sample challenge.
3. In **Project Settings > API Keys**, copy the project URL and the **publishable** key (it starts with `sb_publishable_`). The secret key never goes into the app.
4. On the Free plan, a project is paused after 7 days without activity, and it has no daily backups. For a public launch, the Pro plan avoids pausing and adds daily backups. Note how many days backups are kept; the privacy policy needs that number (step 7).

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
2. Under **Environment Variables**, add these three for Production and Preview:
   - `NEXT_PUBLIC_SUPABASE_URL`: the project URL from step 1
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the publishable key from step 1
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: the key from step 6 (you can add it later)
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

## 7. Finish the legal pages

The privacy policy (`/privacy`) and terms of use (`/terms`) are written in English and Polish for a small app run from Poland. They are a starting template, not legal advice. Have them checked before launch, especially if you run Crema Club as a business.

1. Open `src/lib/legal.ts` and replace everything in square brackets in `LEGAL`: your name or company, address, contact email, the Supabase region, your email service and the backup and log retention days. Change `updated` to the date you publish.
2. The contact email is also where people send appeals, data requests and reports of illegal content (the Digital Services Act requires a point of contact), so use an inbox you read.
3. Accept the data processing terms of your providers: [Supabase DPA](https://supabase.com/legal/dpa), [Vercel DPA](https://vercel.com/legal/dpa), and Google's Maps Platform data processing terms in the Cloud console.
4. The Map tab loads Google Maps as soon as it opens. Some EU data protection authorities expect people to agree before a third-party map loads. If you want to be strict, the map can be switched to load only after a tap.

## 8. Make yourself a moderator

Sign up on the live site, then run this in Supabase's **SQL Editor** with your username:

```sql
update public.profiles set is_moderator = true where username = 'your.username';
```

The moderation page then appears on your profile. Café verification requests, reports, hidden content and the weekly challenge are managed there. To verify a café, look its tax ID up in the [VAT White List](https://wykazpodatnikowvat.mf.gov.pl/) or the REGON search (both linked on each request) and check that the name and address match the café. Small cafés that don't pay VAT only show up in REGON.

## 9. Check it works

On the live address, on your phone:

1. Create an account with email. The confirmation email should arrive from your own address.
2. Pick topics on the welcome screen and follow someone.
3. Post a photo from the camera, and one from the gallery with coffee details.
4. Open the Map tab and check the Google map with café pins.
5. Sign in with Google in a private window.
6. Make a second test account, download its data and delete it in **Settings**.
7. Install the app: **Share > Add to Home Screen** on iPhone, or **Install app** in Chrome on Android.
