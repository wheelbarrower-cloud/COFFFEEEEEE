-- Crema Club: café verification.
-- A café owner sends their tax ID (NIP); a moderator checks it in the public business registers and
-- approves it. Verified cafés get a badge, and only verified cafés show their Crema Club discount.

-- ---------------------------------------------------------------------------
-- Verified cafés
-- ---------------------------------------------------------------------------
alter table public.cafes
  add column verified_at timestamptz,
  add column verified_by uuid references public.profiles (id) on delete set null;

-- Owners can't verify themselves: the new columns aren't in the update grant, and inserts can't set them.
revoke insert on public.cafes from authenticated;
grant insert (name, area, city, lat, lng, closes_at, discount_pct, specialty, description, discount_note, discount_until)
  on public.cafes to authenticated;

-- Renaming a café removes the badge until it's verified again (the badge vouches for the name).
create or replace function public.cafe_rename_unverifies() returns trigger language plpgsql as $$
begin
  if new.name is distinct from old.name then
    new.verified_at := null;
    new.verified_by := null;
  end if;
  return new;
end;
$$;
create trigger cafes_rename_unverifies before update of name on public.cafes
  for each row execute function public.cafe_rename_unverifies();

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
-- Polish tax ID (NIP): 10 digits, the last one a checksum (weights 6 5 7 2 3 4 5 6 7, modulo 11)
-- ---------------------------------------------------------------------------
create or replace function public.valid_nip(nip text) returns boolean language sql immutable as $$
  select case when nip ~ '^[0-9]{10}$' then
    (substr(nip, 1, 1)::int * 6 + substr(nip, 2, 1)::int * 5 + substr(nip, 3, 1)::int * 7
     + substr(nip, 4, 1)::int * 2 + substr(nip, 5, 1)::int * 3 + substr(nip, 6, 1)::int * 4
     + substr(nip, 7, 1)::int * 5 + substr(nip, 8, 1)::int * 6 + substr(nip, 9, 1)::int * 7) % 11
    = substr(nip, 10, 1)::int
  else false end
$$;

-- ---------------------------------------------------------------------------
-- Verification requests
-- ---------------------------------------------------------------------------
create table public.cafe_verifications (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  nip text not null check (public.valid_nip(nip)),
  website text check (char_length(website) <= 200),
  phone text check (char_length(phone) <= 40),
  note text check (char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text check (reject_reason in ('nip_mismatch', 'not_confirmed', 'not_public', 'other')),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
-- one open request per café at a time
create unique index cafe_verifications_one_pending on public.cafe_verifications (cafe_id) where status = 'pending';
create index cafe_verifications_status_idx on public.cafe_verifications (status, created_at);
create trigger cafe_verifications_rate before insert on public.cafe_verifications
  for each row execute function public.rate_limit('3', '1 day', 'requested_by');

alter table public.cafe_verifications enable row level security;
grant select on public.cafe_verifications to authenticated;
grant insert (cafe_id, nip, website, phone, note) on public.cafe_verifications to authenticated;

create policy "owners and moderators see requests" on public.cafe_verifications for select to authenticated
  using (requested_by = auth.uid() or public.is_moderator());
create policy "owners ask to verify their unverified café" on public.cafe_verifications for insert to authenticated
  with check (
    requested_by = auth.uid()
    and exists (select 1 from public.cafes c where c.id = cafe_id and c.owner_id = auth.uid() and c.verified_at is null)
  );

-- Owners get a notification with the outcome
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'follow', 'review', 'hidden', 'report', 'cafe'));

create or replace function public.decide_cafe_verification(request uuid, approve boolean, reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.cafe_verifications;
begin
  if not public.is_moderator() then raise exception 'not_allowed'; end if;
  if not approve and (reason is null or reason not in ('nip_mismatch', 'not_confirmed', 'not_public', 'other')) then
    raise exception 'bad_reason';
  end if;
  select * into r from public.cafe_verifications where id = request and status = 'pending' for update;
  if not found then raise exception 'not_found'; end if;
  -- no one decides on their own café
  if r.requested_by = auth.uid() then raise exception 'not_allowed'; end if;

  update public.cafe_verifications
  set status = case when approve then 'approved' else 'rejected' end,
      reject_reason = case when approve then null else reason end,
      decided_by = auth.uid(),
      decided_at = now()
  where id = request;
  if approve then
    update public.cafes set verified_at = now(), verified_by = auth.uid() where id = r.cafe_id;
  end if;
  insert into public.notifications (recipient_id, type, cafe_id, body)
  values (r.requested_by, 'cafe', r.cafe_id, case when approve then 'verified' else 'rejected:' || reason end);
end;
$$;
revoke all on function public.decide_cafe_verification(uuid, boolean, text) from public, anon;
grant execute on function public.decide_cafe_verification(uuid, boolean, text) to authenticated;
