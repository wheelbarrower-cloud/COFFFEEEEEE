-- Crema Club: automatic photo checks.
--
-- When someone posts, the database asks the "moderate" Edge Function to look at the picture (the photo,
-- or a video's cover frame) with Google Cloud Vision:
--   - nudity or violence likely: the post is hidden at once and its author is told it was the automatic check;
--   - racy, or nothing coffee-related in it: the post stays up and waits in the moderators' queue.
-- A moderator has the last word either way. Without the function's Vision key, posts aren't checked.

-- Findings join the moderators' report queue, without a person behind them
alter table public.reports alter column reporter_id drop not null;
alter table public.reports add column automatic boolean not null default false;
alter table public.reports add constraint reports_person_or_automatic check ((reporter_id is null) = automatic);
-- (people still can't file automatic ones: the insert rule needs reporter_id = their own id)

create or replace function public.on_post_check() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.call_function('moderate', jsonb_build_object('post', new.id));
  return new;
end;
$$;
create trigger posts_check after insert on public.posts for each row execute function public.on_post_check();

-- ---------------------------------------------------------------------------
-- What the function needs (only the function's secret key may call these)
-- ---------------------------------------------------------------------------
/** The picture to check: a photo's small copy (or the photo), or a video's cover frame. */
create or replace function public.moderation_target(post uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('kind', kind, 'media', media_path, 'thumb', thumb_path)
  from public.posts
  where id = post and not hidden;
$$;

/** Records a finding; hides the post when asked to, and tells its author why. */
create or replace function public.moderation_flag(post uuid, reason text, hide boolean, note text) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  author uuid;
begin
  if reason not in ('nudity', 'violence', 'not_coffee') then raise exception 'bad_reason'; end if;
  if not exists (select 1 from public.posts where id = post) then return; end if; -- deleted meanwhile
  if exists (select 1 from public.reports where target_type = 'post' and target_id = post and automatic) then return; end if;
  insert into public.reports (reporter_id, automatic, target_type, target_id, reason, note)
  values (null, true, 'post', post, reason, left(note, 500));
  if hide then
    update public.posts set hidden = true where id = post and not hidden returning author_id into author;
    if author is not null then
      -- ":auto" tells the author it was the automatic check (EU Digital Services Act, article 17)
      insert into public.notifications (recipient_id, type, post_id, body)
      values (author, 'hidden', post, 'post:' || reason || ':auto');
    end if;
  end if;
end;
$$;

revoke all on function public.moderation_target(uuid) from public, anon, authenticated;
revoke all on function public.moderation_flag(uuid, text, boolean, text) from public, anon, authenticated;
grant execute on function public.moderation_target(uuid) to service_role;
grant execute on function public.moderation_flag(uuid, text, boolean, text) to service_role;

-- ---------------------------------------------------------------------------
-- Moderators' decisions go to the people who reported, not to the automatic check
-- ---------------------------------------------------------------------------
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
  where target_type = r.target_type and target_id = r.target_id and status = 'open' and reporter_id is not null;

  if action = 'hide' then
    perform public.set_hidden(r.target_type, r.target_id, true);
    update public.reports set status = 'hidden' where target_type = r.target_type and target_id = r.target_id;
  else
    perform public.set_hidden(r.target_type, r.target_id, false);
    update public.reports set status = 'dismissed' where target_type = r.target_type and target_id = r.target_id;
  end if;
end;
$$;

-- When a moderator hides something only the automatic check flagged, the author is told that too:
-- the notification body is "<what>:<reason>:found" (and "<what>:<reason>" after people's reports)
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
  found boolean;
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
    found := exists (select 1 from public.reports where target_type = t and target_id = target and automatic)
      and not exists (select 1 from public.reports where target_type = t and target_id = target and not automatic);
    insert into public.notifications (recipient_id, type, post_id, body)
    values (author, 'hidden', post, t || ':' || coalesce(why, 'other') || case when found then ':found' else '' end);
  end if;
end;
$$;
revoke all on function public.set_hidden(text, uuid, boolean) from public, anon, authenticated;
