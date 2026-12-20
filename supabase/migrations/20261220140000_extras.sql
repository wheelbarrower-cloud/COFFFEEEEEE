-- Crema Club: notifications, search, café discount details, weekly challenges

create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Café details and discounts
-- ---------------------------------------------------------------------------
alter table public.cafes
  add column description text check (char_length(description) <= 300),
  add column discount_note text check (char_length(discount_note) <= 120),
  add column discount_until date;
grant update (description, discount_note, discount_until) on public.cafes to authenticated;

-- the view lists columns at creation time, so rebuild it
drop view public.cafe_stats;
create view public.cafe_stats with (security_invoker = true) as
  select c.*,
         coalesce(round(avg(r.rating)::numeric, 1), 0) as rating,
         count(r.id) as review_count
  from public.cafes c
  left join public.reviews r on r.cafe_id = c.id and not r.hidden
  group by c.id;
grant select on public.cafe_stats to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Weekly challenges
-- ---------------------------------------------------------------------------
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  title_en text not null check (char_length(title_en) between 2 and 80),
  title_pl text not null check (char_length(title_pl) between 2 and 80),
  body_en text check (char_length(body_en) <= 400),
  body_pl text check (char_length(body_pl) <= 400),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index challenges_time_idx on public.challenges (starts_at, ends_at);

alter table public.posts add column challenge_id uuid references public.challenges (id) on delete set null;
create index posts_challenge_idx on public.posts (challenge_id) where challenge_id is not null;

-- entries only while the challenge is running
create or replace function public.check_challenge_open()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.challenge_id is not null and not exists (
    select 1 from public.challenges where id = new.challenge_id and now() between starts_at and ends_at
  ) then
    raise exception 'challenge_closed';
  end if;
  return new;
end;
$$;
create trigger posts_challenge_open before insert on public.posts for each row execute function public.check_challenge_open();

alter table public.challenges enable row level security;
grant select on public.challenges to anon, authenticated;
grant insert, update, delete on public.challenges to authenticated;
create policy "challenges are public" on public.challenges for select using (true);
create policy "moderators add challenges" on public.challenges for insert to authenticated with check (public.is_moderator());
create policy "moderators edit challenges" on public.challenges for update to authenticated using (public.is_moderator()) with check (public.is_moderator());
create policy "moderators remove challenges" on public.challenges for delete to authenticated using (public.is_moderator());

-- ---------------------------------------------------------------------------
-- Notifications (written by triggers, read by the recipient)
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete cascade,
  type text not null check (type in ('like', 'comment', 'follow', 'review')),
  post_id uuid references public.posts (id) on delete cascade,
  cafe_id uuid references public.cafes (id) on delete cascade,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);

alter table public.notifications enable row level security;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "see own notifications" on public.notifications for select to authenticated using (recipient_id = auth.uid());
create policy "mark own notifications read" on public.notifications for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy "clear own notifications" on public.notifications for delete to authenticated using (recipient_id = auth.uid());

create or replace function public.notify(recipient uuid, actor uuid, kind text, post uuid, cafe uuid, txt text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if recipient is null or actor is null or recipient = actor then return; end if;
  if exists (select 1 from public.blocks where (blocker_id = recipient and blocked_id = actor) or (blocker_id = actor and blocked_id = recipient)) then
    return;
  end if;
  -- one notification per like or follow, even if someone toggles it repeatedly
  if kind in ('like', 'follow') then
    delete from public.notifications
    where recipient_id = recipient and actor_id = actor and type = kind and post_id is not distinct from post;
  end if;
  insert into public.notifications (recipient_id, actor_id, type, post_id, cafe_id, body)
  values (recipient, actor, kind, post, cafe, left(txt, 140));
end;
$$;
revoke all on function public.notify(uuid, uuid, text, uuid, uuid, text) from public, anon, authenticated;

create or replace function public.on_like() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify((select author_id from public.posts where id = new.post_id), new.user_id, 'like', new.post_id, null, null);
  return new;
end; $$;
create trigger likes_notify after insert on public.likes for each row execute function public.on_like();

create or replace function public.on_comment() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify((select author_id from public.posts where id = new.post_id), new.author_id, 'comment', new.post_id, null, new.body);
  return new;
end; $$;
create trigger comments_notify after insert on public.comments for each row execute function public.on_comment();

create or replace function public.on_follow() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify(new.followee_id, new.follower_id, 'follow', null, null, null);
  return new;
end; $$;
create trigger follows_notify after insert on public.follows for each row execute function public.on_follow();

create or replace function public.on_review() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify((select owner_id from public.cafes where id = new.cafe_id), new.author_id, 'review', null, new.cafe_id, new.body);
  return new;
end; $$;
create trigger reviews_notify after insert on public.reviews for each row execute function public.on_review();

-- ---------------------------------------------------------------------------
-- Search: fast "contains" matching on names and titles
-- ---------------------------------------------------------------------------
create index profiles_username_trgm on public.profiles using gin (username gin_trgm_ops);
create index profiles_name_trgm on public.profiles using gin (display_name gin_trgm_ops);
create index cafes_name_trgm on public.cafes using gin (name gin_trgm_ops);
create index cafes_city_trgm on public.cafes using gin (city gin_trgm_ops);
create index posts_title_trgm on public.posts using gin (title gin_trgm_ops);
create index posts_drink_trgm on public.posts using gin (drink gin_trgm_ops);
