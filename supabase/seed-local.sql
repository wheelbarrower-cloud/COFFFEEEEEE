-- For the Supabase on your computer only; never run this on the live project (DEPLOY.md, step 7
-- sets the real values there).
--
-- Where the database finds its Edge Functions ("push" and "moderate"), and the shared secret it sends
-- along (matches supabase/functions/.env from `node scripts/function-keys.mjs --local`).
select vault.create_secret('http://kong:8000', 'project_url');
select vault.create_secret('local-function-secret', 'function_secret');
