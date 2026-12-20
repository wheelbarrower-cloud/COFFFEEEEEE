-- Crema Club: phone push notifications (Web Push).
--
-- When a notification is saved, the database asks the "push" Edge Function to send it to the
-- recipient's phones. Once an hour it also asks for the daily "post your coffee" reminder.
-- The functions' address and a shared secret live in Vault (see DEPLOY.md, step 7); until they're
-- set, nothing is sent and everything else works as before.

create extension if not exists pg_net with schema extensions;
-- as Supabase's Cron guide sets it up
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

-- ---------------------------------------------------------------------------
-- Preferences
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column locale text not null default 'en' check (locale in ('en', 'pl')),
  add column timezone text not null default 'Europe/Warsaw' check (char_length(timezone) <= 64),
  add column push_activity boolean not null default true,
  -- café discounts are marketing: they need their own yes, so they start off
  add column push_offers boolean not null default false,
  add column push_reminder boolean not null default false,
  add column push_reminder_hour smallint not null default 9 check (push_reminder_hour between 0 and 23);
grant update (locale, timezone, push_activity, push_offers, push_reminder, push_reminder_hour) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Devices: one row per browser or installed app that turned notifications on
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https?://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 80 and 100),
  auth text not null check (char_length(auth) between 16 and 32),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
grant select, delete on public.push_subscriptions to authenticated;
create policy "see own devices" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy "remove own devices" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

-- Saving goes through this function, so a phone that changes hands moves to the person now signed in.
create or replace function public.save_push_subscription(sub_endpoint text, sub_p256dh text, sub_auth text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_allowed'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (me, sub_endpoint, sub_p256dh, sub_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  -- at most 10 devices per person
  delete from public.push_subscriptions
  where id in (select id from public.push_subscriptions where user_id = me order by created_at desc offset 10);
end;
$$;
revoke all on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Café discounts: followers of a verified café hear about a new discount (at most once a week per café)
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'follow', 'review', 'hidden', 'report', 'cafe', 'discount'));

create or replace function public.on_cafe_discount() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.verified_at is null or new.discount_pct is null or new.owner_id is null then return new; end if;
  if tg_op = 'UPDATE' and old.verified_at is not null and old.discount_pct is not distinct from new.discount_pct then
    return new;
  end if;
  perform public.notify(f.follower_id, new.owner_id, 'discount', null, new.id, new.discount_pct::text)
  from public.follows f
  where f.followee_id = new.owner_id
    and not exists (
      select 1 from public.notifications n
      where n.recipient_id = f.follower_id and n.type = 'discount' and n.cafe_id = new.id
        and n.created_at > now() - interval '7 days'
    );
  return new;
end;
$$;
create trigger cafes_discount_notify after insert or update of discount_pct, verified_at on public.cafes
  for each row execute function public.on_cafe_discount();

-- ---------------------------------------------------------------------------
-- Calling the Edge Functions (in the background: the database doesn't wait for them)
-- ---------------------------------------------------------------------------
-- Vault secrets (set once per project, see DEPLOY.md, step 7):
--   project_url      https://<project-ref>.supabase.co
--   function_secret  the same random value as the functions' FUNCTION_SECRET
create or replace function public.call_function(fn text, payload jsonb) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  url text := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url');
  secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'function_secret');
begin
  if url is null or secret is null then return; end if; -- the functions aren't set up on this project
  perform net.http_post(
    url := rtrim(url, '/') || '/functions/v1/' || fn,
    body := payload,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-function-secret', secret)
  );
end;
$$;
revoke all on function public.call_function(text, jsonb) from public, anon, authenticated;

create or replace function public.on_notification_push() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.push_subscriptions s
    join public.profiles p on p.id = s.user_id
    where s.user_id = new.recipient_id
      and case when new.type = 'discount' then p.push_offers else p.push_activity end
  ) then
    perform public.call_function('push', jsonb_build_object('notification', new.id));
  end if;
  return new;
end;
$$;
create trigger notifications_push after insert on public.notifications
  for each row execute function public.on_notification_push();

-- ---------------------------------------------------------------------------
-- What the function needs (only the function's secret key may call these)
-- ---------------------------------------------------------------------------
create or replace function public.push_devices(uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)), '[]'::jsonb)
  from public.push_subscriptions where user_id = uid;
$$;

/** A notification ready to send: who, in which language, what happened, and to which devices. */
create or replace function public.push_message(notification uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'type', n.type,
    'body', n.body,
    'post', n.post_id,
    'cafe', n.cafe_id,
    'cafe_name', c.name,
    'actor', a.username,
    'locale', r.locale,
    'devices', public.push_devices(n.recipient_id)
  )
  from public.notifications n
  join public.profiles r on r.id = n.recipient_id
  left join public.profiles a on a.id = n.actor_id
  left join public.cafes c on c.id = n.cafe_id
  where n.id = notification
    and case when n.type = 'discount' then r.push_offers else r.push_activity end;
$$;

-- Days in a row with a post, ending yesterday (in the person's time zone)
create or replace function public.posting_streak(uid uuid, tz text) returns int language sql stable as $$
  select count(*)::int
  from (
    select d, row_number() over (order by d desc) as rn
    from (
      select distinct (created_at at time zone tz)::date as d
      from public.posts
      where author_id = uid and created_at > now() - interval '400 days'
    ) days
    where d < (now() at time zone tz)::date
  ) ranked
  where d = (now() at time zone tz)::date - rn::int;
$$;

/** People whose reminder hour is now, who haven't posted today and have a device. */
create or replace function public.push_reminders() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'locale', p.locale,
    'streak', public.posting_streak(p.id, p.timezone),
    'devices', public.push_devices(p.id)
  )), '[]'::jsonb)
  from public.profiles p
  join pg_timezone_names tz on tz.name = p.timezone
  where p.push_reminder
    and extract(hour from now() at time zone p.timezone) = p.push_reminder_hour
    and exists (select 1 from public.push_subscriptions s where s.user_id = p.id)
    and not exists (
      select 1 from public.posts x
      where x.author_id = p.id and (x.created_at at time zone p.timezone)::date = (now() at time zone p.timezone)::date
    );
$$;

/** Devices the push service says are gone (uninstalled app, revoked permission). */
create or replace function public.push_forget(ids uuid[]) returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where id = any(ids);
$$;

revoke all on function public.push_devices(uuid) from public, anon, authenticated;
revoke all on function public.push_message(uuid) from public, anon, authenticated;
revoke all on function public.push_reminders() from public, anon, authenticated;
revoke all on function public.push_forget(uuid[]) from public, anon, authenticated;
grant execute on function public.push_message(uuid) to service_role;
grant execute on function public.push_reminders() to service_role;
grant execute on function public.push_forget(uuid[]) to service_role;

-- The daily reminder: every hour, for the people whose chosen hour it is
select cron.schedule('crema-daily-reminder', '0 * * * *', $$select public.call_function('push', '{"reminders": true}'::jsonb)$$);
