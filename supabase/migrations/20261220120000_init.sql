-- Crema Club: initial schema
-- Tables, access rules (row level security), spam limits, auto-hide on reports, storage buckets.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profiles (one per sign-in)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._]{3,24}$'),
  display_name text check (char_length(display_name) <= 50),
  bio text check (char_length(bio) <= 160),
  avatar_path text,
  kind text not null default 'person' check (kind in ('person', 'cafe')),
  is_moderator boolean not null default false,
  created_at timestamptz not null default now()
);

-- A profile is created automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base text := lower(regexp_replace(split_part(coalesce(new.email, 'user'), '@', 1), '[^a-z0-9._]', '', 'gi'));
  candidate text;
begin
  if char_length(base) < 3 then base := 'coffee'; end if;
  base := left(base, 18);
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    candidate := base || '.' || substr(md5(random()::text), 1, 4);
  end loop;
  insert into public.profiles (id, username, display_name)
  values (new.id, candidate, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 50));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_moderator from public.profiles where id = auth.uid()), false);
$$;

-- ---------------------------------------------------------------------------
-- Blocks (used by the other tables' rules, so it comes first)
-- ---------------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- true when the signed-in person blocked this author, or this author blocked them
create or replace function public.is_blocked(other uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = auth.uid() and blocked_id = other)
       or (blocker_id = other and blocked_id = auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- Cafés
-- ---------------------------------------------------------------------------
create table public.cafes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete set null default auth.uid(),
  name text not null check (char_length(name) between 2 and 60),
  area text check (char_length(area) <= 60),
  city text check (char_length(city) <= 60),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  closes_at time,
  discount_pct int check (discount_pct between 1 and 50),
  specialty boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Posts, comments, likes, saves, follows, reviews
-- ---------------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('photo', 'video')),
  media_path text not null,
  thumb_path text,
  duration_s numeric check (duration_s between 0 and 61),
  title text not null check (char_length(title) between 1 and 120),
  drink text check (char_length(drink) <= 40),
  place text check (char_length(place) <= 80),
  cafe_id uuid references public.cafes (id) on delete set null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index posts_feed_idx on public.posts (created_at desc) where not hidden;
create index posts_author_idx on public.posts (author_id, created_at desc);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);

create table public.likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.saves (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  rating int not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 1 and 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (cafe_id, author_id) -- one review per person per café
);

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  target_type text not null check (target_type in ('post', 'comment', 'review', 'profile')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'harassment', 'nudity', 'violence', 'not_coffee', 'other')),
  note text check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open', 'hidden', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
create index reports_open_idx on public.reports (status, created_at) where status = 'open';

-- ---------------------------------------------------------------------------
-- Stats views (run with the caller's rights, so access rules still apply)
-- ---------------------------------------------------------------------------
create view public.cafe_stats with (security_invoker = true) as
  select c.*,
         coalesce(round(avg(r.rating)::numeric, 1), 0) as rating,
         count(r.id) as review_count
  from public.cafes c
  left join public.reviews r on r.cafe_id = c.id and not r.hidden
  group by c.id;

create view public.profile_stats with (security_invoker = true) as
  select p.id,
         (select count(*) from public.posts x where x.author_id = p.id and not x.hidden) as posts,
         (select count(*) from public.follows f where f.followee_id = p.id) as followers,
         (select count(*) from public.follows f where f.follower_id = p.id) as following
  from public.profiles p;

-- ---------------------------------------------------------------------------
-- Spam limits
-- ---------------------------------------------------------------------------
create or replace function public.rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  max_n int := tg_argv[0]::int;
  win interval := tg_argv[1]::interval;
  col text := tg_argv[2];
  n int;
begin
  execute format('select count(*) from %I.%I where %I = $1 and created_at > now() - $2', tg_table_schema, tg_table_name, col)
    into n using auth.uid(), win;
  if n >= max_n then
    raise exception 'rate_limited' using hint = format('At most %s per %s', max_n, win);
  end if;
  return new;
end;
$$;

create trigger posts_rate before insert on public.posts for each row execute function public.rate_limit('10', '1 hour', 'author_id');
create trigger comments_rate before insert on public.comments for each row execute function public.rate_limit('30', '10 minutes', 'author_id');
create trigger reviews_rate before insert on public.reviews for each row execute function public.rate_limit('10', '1 hour', 'author_id');
create trigger reports_rate before insert on public.reports for each row execute function public.rate_limit('20', '1 hour', 'reporter_id');
create trigger follows_rate before insert on public.follows for each row execute function public.rate_limit('100', '1 hour', 'follower_id');

-- ---------------------------------------------------------------------------
-- Moderation: hide content after 3 reports from different people, and a moderator tool
-- ---------------------------------------------------------------------------
create or replace function public.set_hidden(t text, target uuid, value boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if t = 'post' then update public.posts set hidden = value where id = target;
  elsif t = 'comment' then update public.comments set hidden = value where id = target;
  elsif t = 'review' then update public.reviews set hidden = value where id = target;
  end if;
end;
$$;
revoke all on function public.set_hidden(text, uuid, boolean) from public, anon, authenticated;

create or replace function public.auto_hide()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(distinct reporter_id) from public.reports
      where target_type = new.target_type and target_id = new.target_id and status = 'open') >= 3 then
    perform public.set_hidden(new.target_type, new.target_id, true);
  end if;
  return new;
end;
$$;
create trigger reports_auto_hide after insert on public.reports for each row execute function public.auto_hide();

-- Moderators: action = 'hide' | 'restore' | 'dismiss'
create or replace function public.moderate(report_id uuid, action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare r public.reports;
begin
  if not public.is_moderator() then raise exception 'not_allowed'; end if;
  select * into r from public.reports where id = report_id;
  if not found then raise exception 'not_found'; end if;
  if action = 'hide' then
    perform public.set_hidden(r.target_type, r.target_id, true);
    update public.reports set status = 'hidden' where target_type = r.target_type and target_id = r.target_id;
  elsif action = 'restore' or action = 'dismiss' then
    perform public.set_hidden(r.target_type, r.target_id, false);
    update public.reports set status = 'dismissed' where target_type = r.target_type and target_id = r.target_id;
  else
    raise exception 'bad_action';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Access rules
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.blocks enable row level security;
alter table public.cafes enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.saves enable row level security;
alter table public.follows enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;

-- Table privileges (row level security above still decides which rows)
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, delete on public.profiles, public.blocks, public.cafes, public.posts, public.comments,
  public.likes, public.saves, public.follows, public.reviews, public.reports to authenticated;
grant execute on function public.moderate(uuid, text), public.is_moderator(), public.is_blocked(uuid) to authenticated;

-- People may only change these columns themselves; hidden flags, moderator status and owners stay protected.
revoke update on public.profiles from anon, authenticated;
grant update (username, display_name, bio, avatar_path, kind) on public.profiles to authenticated;
revoke update on public.posts from anon, authenticated;
grant update (title, drink, place, cafe_id) on public.posts to authenticated;
revoke update on public.comments, public.reviews from anon, authenticated;
grant update (body) on public.comments to authenticated;
grant update (rating, body) on public.reviews to authenticated;
revoke update on public.cafes from anon, authenticated;
grant update (name, area, city, lat, lng, closes_at, discount_pct, specialty) on public.cafes to authenticated;
revoke update on public.reports from anon, authenticated;

-- profiles
create policy "profiles are public" on public.profiles for select using (true);
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- blocks
create policy "see own blocks" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "block someone" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "unblock" on public.blocks for delete to authenticated using (blocker_id = auth.uid());

-- cafés
create policy "cafés are public" on public.cafes for select
  using (not hidden or owner_id = auth.uid() or public.is_moderator());
create policy "café accounts add their café" on public.cafes for insert to authenticated
  with check (owner_id = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and kind = 'cafe'));
create policy "owners edit their café" on public.cafes for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners remove their café" on public.cafes for delete to authenticated using (owner_id = auth.uid());

-- posts
create policy "see posts" on public.posts for select
  using ((not hidden and not public.is_blocked(author_id)) or author_id = auth.uid() or public.is_moderator());
create policy "create own posts" on public.posts for insert to authenticated with check (author_id = auth.uid());
create policy "edit own posts" on public.posts for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "delete own posts" on public.posts for delete to authenticated using (author_id = auth.uid());

-- comments
create policy "see comments" on public.comments for select
  using ((not hidden and not public.is_blocked(author_id)) or author_id = auth.uid() or public.is_moderator());
create policy "comment" on public.comments for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (select 1 from public.posts p where p.id = post_id and not p.hidden and not public.is_blocked(p.author_id))
  );
create policy "edit own comments" on public.comments for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "delete own comments or comments on own posts" on public.comments for delete to authenticated
  using (author_id = auth.uid() or exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));

-- likes
create policy "likes are public" on public.likes for select using (true);
create policy "like" on public.likes for insert to authenticated with check (user_id = auth.uid());
create policy "unlike" on public.likes for delete to authenticated using (user_id = auth.uid());

-- saves (private)
create policy "see own saves" on public.saves for select to authenticated using (user_id = auth.uid());
create policy "save" on public.saves for insert to authenticated with check (user_id = auth.uid());
create policy "unsave" on public.saves for delete to authenticated using (user_id = auth.uid());

-- follows
create policy "follows are public" on public.follows for select using (true);
create policy "follow" on public.follows for insert to authenticated
  with check (follower_id = auth.uid() and not public.is_blocked(followee_id));
create policy "unfollow" on public.follows for delete to authenticated using (follower_id = auth.uid());

-- reviews
create policy "see reviews" on public.reviews for select
  using ((not hidden and not public.is_blocked(author_id)) or author_id = auth.uid() or public.is_moderator());
create policy "review" on public.reviews for insert to authenticated with check (author_id = auth.uid());
create policy "edit own review" on public.reviews for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "delete own review" on public.reviews for delete to authenticated using (author_id = auth.uid());

-- reports
create policy "report" on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "see own reports, moderators see all" on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_moderator());

-- ---------------------------------------------------------------------------
-- Storage: public "media" bucket; each person writes only inside their own folder (<user id>/...)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media', 'media', true, 52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm']
)
on conflict (id) do nothing;

create policy "upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "replace own files" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
