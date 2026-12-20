-- Crema Club: coffee and brew details, community averages, onboarding interests,
-- comment settings, and account deletion.

-- ---------------------------------------------------------------------------
-- Coffee and brew details on posts
-- ---------------------------------------------------------------------------
alter table public.posts
  add column beans text check (char_length(beans) <= 60),
  add column roaster text check (char_length(roaster) <= 60),
  add column origin text check (char_length(origin) <= 60),
  add column roast text check (roast in ('light', 'medium', 'dark')),
  add column method text check (method in ('espresso', 'v60', 'aeropress', 'french_press', 'chemex', 'moka', 'cold_brew', 'other')),
  add column dose_g numeric check (dose_g between 1 and 100),
  add column yield_g numeric check (yield_g between 1 and 2000),
  add column brew_time_s int check (brew_time_s between 1 and 86400),
  add column temp_c int check (temp_c between 0 and 100),
  add column bean_rating int check (bean_rating between 1 and 5);
grant update (beans, roaster, origin, roast, method, dose_g, yield_g, brew_time_s, temp_c, bean_rating) on public.posts to authenticated;
create index posts_beans_idx on public.posts (lower(trim(beans)), lower(trim(coalesce(roaster, '')))) where beans is not null;
create index posts_beans_trgm on public.posts using gin (beans gin_trgm_ops);

-- Community averages per coffee (same beans and roaster, any capitalisation)
create view public.bean_averages with (security_invoker = true) as
  select lower(trim(beans)) as beans_key,
         lower(trim(coalesce(roaster, ''))) as roaster_key,
         count(*) as posts,
         round(avg(bean_rating)::numeric, 1) as rating,
         count(bean_rating) as ratings,
         round(avg(dose_g)::numeric, 1) as dose_g,
         round(avg(yield_g / nullif(dose_g, 0))::numeric, 1) as ratio,
         round(avg(temp_c)::numeric, 0) as temp_c,
         round(avg(brew_time_s)::numeric, 0) as brew_time_s
  from public.posts
  where beans is not null and not hidden
  group by 1, 2;
grant select on public.bean_averages to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profile settings
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column interests text[], -- null until onboarding is done
  add column comment_policy text not null default 'everyone' check (comment_policy in ('everyone', 'following', 'nobody'));
grant update (interests, comment_policy) on public.profiles to authenticated;

-- Comments respect the post author's "who can comment" setting
drop policy "comment" on public.comments;
create policy "comment" on public.comments for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1
      from public.posts p
      join public.profiles a on a.id = p.author_id
      where p.id = post_id
        and not p.hidden
        and not public.is_blocked(p.author_id)
        and (
          p.author_id = auth.uid()
          or a.comment_policy = 'everyone'
          or (a.comment_policy = 'following'
              and exists (select 1 from public.follows f where f.follower_id = p.author_id and f.followee_id = auth.uid()))
        )
    )
  );

-- ---------------------------------------------------------------------------
-- Delete my account (the app removes the person's files from storage first)
-- ---------------------------------------------------------------------------
-- People can list their own files: needed to download their data and to delete them.
-- (Everyone can still view media through public links, as before.)
create policy "see own files" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  delete from public.cafes where owner_id = me;
  delete from auth.users where id = me; -- profile and everything that belongs to it go with it
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Tell authors when their post, comment or review is hidden, and why
-- (EU Digital Services Act, article 17: statement of reasons)
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'follow', 'review', 'hidden', 'report'));

create or replace function public.set_hidden(t text, target uuid, value boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  author uuid;
  post uuid;
  why text;
begin
  if t = 'post' then
    update public.posts set hidden = value where id = target and hidden <> value returning author_id, id into author, post;
  elsif t = 'comment' then
    update public.comments set hidden = value where id = target and hidden <> value returning author_id, post_id into author, post;
  elsif t = 'review' then
    update public.reviews set hidden = value where id = target and hidden <> value returning author_id into author;
  end if;
  -- only when something was actually hidden just now
  if value and author is not null then
    select reason into why
    from public.reports
    where target_type = t and target_id = target
    group by reason
    order by count(*) desc, reason
    limit 1;
    insert into public.notifications (recipient_id, type, post_id, body)
    values (author, 'hidden', post, t || ':' || coalesce(why, 'other'));
  end if;
end;
$$;
revoke all on function public.set_hidden(text, uuid, boolean) from public, anon, authenticated;

-- Moderators' decisions are also sent to the people who reported the content
-- (EU Digital Services Act, article 16(5))
create or replace function public.moderate(report_id uuid, action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.reports;
  post uuid;
begin
  if not public.is_moderator() then raise exception 'not_allowed'; end if;
  if action not in ('hide', 'restore', 'dismiss') then raise exception 'bad_action'; end if;
  select * into r from public.reports where id = report_id;
  if not found then raise exception 'not_found'; end if;

  post := case r.target_type
    when 'post' then r.target_id
    when 'comment' then (select c.post_id from public.comments c where c.id = r.target_id)
  end;
  insert into public.notifications (recipient_id, type, post_id, body)
  select distinct reporter_id, 'report', post, r.target_type || ':' || case when action = 'hide' then 'hidden' else 'kept' end
  from public.reports
  where target_type = r.target_type and target_id = r.target_id and status = 'open';

  if action = 'hide' then
    perform public.set_hidden(r.target_type, r.target_id, true);
    update public.reports set status = 'hidden' where target_type = r.target_type and target_id = r.target_id;
  else
    perform public.set_hidden(r.target_type, r.target_id, false);
    update public.reports set status = 'dismissed' where target_type = r.target_type and target_id = r.target_id;
  end if;
end;
$$;
