-- For the Supabase on your computer only; never run this on the live project (DEPLOY.md, step 7
-- sets the real values there).
--
-- Phone push notifications: where the database finds the "push" function, and the shared secret it
-- sends along (matches supabase/functions/.env from `node scripts/push-keys.mjs --local`).
select vault.create_secret('http://kong:8000', 'project_url');
select vault.create_secret('local-push-secret', 'push_webhook_secret');
