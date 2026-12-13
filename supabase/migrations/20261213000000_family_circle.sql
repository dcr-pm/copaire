-- Family Circle, first version: invited members (grandparents, a sitter, an older child),
-- a private feed, a garden boost, a weekly family challenge, a daily drawing and a family streak.
--
-- Circle members are kept apart from parents. They are NOT rows in public.member, so every
-- existing policy that uses private.is_family_member() (items, the effort log, children,
-- family settings) still admits parents only. Circle members reach only the circle tables
-- below and a few read-only functions that return what the circle screen needs.

-- ---------------------------------------------------------------- tables

create table public.circle_member (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 50),
  kind text not null check (kind in ('grandparent', 'sitter', 'kid', 'other')),
  invited_by uuid references public.member (id) on delete set null,
  created_at timestamptz not null default now()
);
-- First version: one family per account, as for parents.
create unique index circle_member_user_id_key on public.circle_member (user_id);
create index circle_member_family_id_idx on public.circle_member (family_id);

create table public.circle_invite (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  -- SHA-256 of the link's token, in hex. The token itself is never stored.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- Who the invite is for, as the parent wrote it ("Grandma Jo"). Suggested as their name.
  label text not null check (char_length(btrim(label)) between 1 and 50),
  kind text not null check (kind in ('grandparent', 'sitter', 'kid', 'other')),
  created_by uuid references public.member (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references public.circle_member (id) on delete set null
);
create index circle_invite_family_id_idx on public.circle_invite (family_id);

-- Posts: a short note or a drawing. Written by a parent or a circle member, never both.
create table public.circle_post (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  author_member_id uuid references public.member (id) on delete set null,
  -- Someone who leaves the circle takes their posts with them.
  author_circle_member_id uuid references public.circle_member (id) on delete cascade,
  kind text not null check (kind in ('note', 'drawing')),
  body text check (body is null or char_length(btrim(body)) between 1 and 500),
  -- A drawing is a short list of pen strokes (see lib/circle.ts), not an image file.
  drawing jsonb check (drawing is null or octet_length(drawing::text) <= 60000),
  -- The day's drawing prompt it answers, if any.
  prompt text check (prompt is null or char_length(prompt) <= 120),
  created_at timestamptz not null default now(),
  check (num_nonnulls(author_member_id, author_circle_member_id) <= 1),
  check ((kind = 'note' and body is not null and drawing is null)
      or (kind = 'drawing' and drawing is not null))
);
create index circle_post_family_created_idx on public.circle_post (family_id, created_at desc);

-- Garden boost: one "water" per person per day. Counts toward the garden on days that are logged.
create table public.garden_water (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  author_member_id uuid references public.member (id) on delete set null,
  author_circle_member_id uuid references public.circle_member (id) on delete set null,
  -- The family's local date, set by the server.
  day date not null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(author_member_id, author_circle_member_id) <= 1)
);
create unique index garden_water_once_a_day on public.garden_water
  (family_id, day, coalesce(author_member_id, author_circle_member_id));
create index garden_water_family_day_idx on public.garden_water (family_id, day);

-- One shared challenge a week, set by a parent.
create table public.family_challenge (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  -- Monday of the family's local week, set by the server.
  week_start date not null,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  target_days integer not null check (target_days between 1 and 7),
  created_by uuid references public.member (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index family_challenge_week_key on public.family_challenge (family_id, week_start);

create table public.challenge_check_in (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.family_challenge (id) on delete cascade,
  family_id uuid not null references public.family (id) on delete cascade,
  author_member_id uuid references public.member (id) on delete cascade,
  author_circle_member_id uuid references public.circle_member (id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(author_member_id, author_circle_member_id) = 1)
);
create unique index challenge_check_in_once_a_day on public.challenge_check_in
  (challenge_id, day, coalesce(author_member_id, author_circle_member_id));

-- ---------------------------------------------------------------- helpers

-- The signed-in user's circle member id in the family, or null.
create or replace function private.my_circle_member_id(fid uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select c.id from public.circle_member c
  where c.family_id = fid and c.user_id = auth.uid()
  limit 1;
$$;

-- True for a parent of the family or a member of its circle.
create or replace function private.in_circle(fid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_family_member(fid) or private.my_circle_member_id(fid) is not null;
$$;

-- Today's date where the family lives, from the server clock.
create or replace function private.family_today(fid uuid)
returns date
language sql stable security definer set search_path = ''
as $$
  select (now() at time zone f.time_zone)::date from public.family f where f.id = fid;
$$;

revoke all on function private.my_circle_member_id(uuid), private.in_circle(uuid), private.family_today(uuid)
  from public;
grant execute on function private.my_circle_member_id(uuid), private.in_circle(uuid), private.family_today(uuid)
  to authenticated;

-- ---------------------------------------------------------------- integrity triggers

-- Who wrote it and when always come from the server.
create or replace function private.stamp_circle_author()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.author_member_id := private.my_member_id(new.family_id);
  new.author_circle_member_id := case
    when new.author_member_id is null then private.my_circle_member_id(new.family_id) end;
  if new.author_member_id is null and new.author_circle_member_id is null then
    raise exception 'Only the family circle can add this';
  end if;
  new.created_at := now();
  if tg_table_name in ('garden_water', 'challenge_check_in') then
    new.day := private.family_today(new.family_id);
  end if;
  if tg_table_name = 'circle_post' then
    if new.kind = 'note' then
      new.prompt := null;
    end if;
  end if;
  return new;
end;
$$;
create trigger circle_post_stamp before insert on public.circle_post
  for each row execute function private.stamp_circle_author();
create trigger garden_water_stamp before insert on public.garden_water
  for each row execute function private.stamp_circle_author();

create or replace function private.stamp_check_in()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_week date;
begin
  select c.week_start into v_week from public.family_challenge c
    where c.id = new.challenge_id and c.family_id = new.family_id;
  if v_week is null then
    raise exception 'Challenge must belong to the same family';
  end if;
  new.author_member_id := private.my_member_id(new.family_id);
  new.author_circle_member_id := case
    when new.author_member_id is null then private.my_circle_member_id(new.family_id) end;
  new.created_at := now();
  new.day := private.family_today(new.family_id);
  if new.day < v_week or new.day > v_week + 6 then
    raise exception 'That challenge has ended';
  end if;
  return new;
end;
$$;
create trigger challenge_check_in_stamp before insert on public.challenge_check_in
  for each row execute function private.stamp_check_in();

create or replace function private.stamp_challenge()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := private.my_member_id(new.family_id);
    new.week_start := private.family_today(new.family_id)
      - ((extract(isodow from private.family_today(new.family_id))::int) - 1);
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.week_start := old.week_start;
  end if;
  return new;
end;
$$;
create trigger family_challenge_stamp before insert or update on public.family_challenge
  for each row execute function private.stamp_challenge();

-- Invites last seven days and are used once. Times come from the server.
create or replace function private.stamp_invite()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.created_at := now();
  new.expires_at := now() + interval '7 days';
  new.used_at := null;
  new.used_by := null;
  new.created_by := private.my_member_id(new.family_id);
  if (select count(*) from public.circle_invite i
      where i.family_id = new.family_id and i.used_at is null and i.expires_at > now()) >= 10 then
    raise exception 'Too many open invites';
  end if;
  return new;
end;
$$;
create trigger circle_invite_stamp before insert on public.circle_invite
  for each row execute function private.stamp_invite();

-- ---------------------------------------------------------------- row-level security

alter table public.circle_member enable row level security;
alter table public.circle_invite enable row level security;
alter table public.circle_post enable row level security;
alter table public.garden_water enable row level security;
alter table public.family_challenge enable row level security;
alter table public.challenge_check_in enable row level security;

revoke all on public.circle_member, public.circle_invite, public.circle_post, public.garden_water,
  public.family_challenge, public.challenge_check_in from anon, authenticated;

-- circle_member: the circle can see who is in it. Joining only through join_circle().
-- Members can rename themselves. Parents can remove anyone; anyone can leave.
grant select, delete on public.circle_member to authenticated;
grant update (display_name) on public.circle_member to authenticated;
create policy circle_member_select on public.circle_member for select to authenticated
  using (private.in_circle(family_id));
create policy circle_member_update on public.circle_member for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy circle_member_delete on public.circle_member for delete to authenticated
  using (user_id = auth.uid() or private.is_family_member(family_id));

-- circle_invite: parents only. The token hash is never readable.
grant select (id, family_id, label, kind, created_by, created_at, expires_at, used_at, used_by)
  on public.circle_invite to authenticated;
grant insert (family_id, token_hash, label, kind) on public.circle_invite to authenticated;
grant delete on public.circle_invite to authenticated;
create policy circle_invite_select on public.circle_invite for select to authenticated
  using (private.is_family_member(family_id));
create policy circle_invite_insert on public.circle_invite for insert to authenticated
  with check (private.is_family_member(family_id));
create policy circle_invite_delete on public.circle_invite for delete to authenticated
  using (private.is_family_member(family_id));

-- circle_post: the circle reads and writes. Authors delete their own; parents can delete any.
grant select, delete on public.circle_post to authenticated;
grant insert (family_id, kind, body, drawing, prompt) on public.circle_post to authenticated;
create policy circle_post_select on public.circle_post for select to authenticated
  using (private.in_circle(family_id));
create policy circle_post_insert on public.circle_post for insert to authenticated
  with check (private.in_circle(family_id));
create policy circle_post_delete on public.circle_post for delete to authenticated
  using (private.is_family_member(family_id)
    or (author_circle_member_id is not null
        and author_circle_member_id = private.my_circle_member_id(family_id)));

-- garden_water
grant select on public.garden_water to authenticated;
grant insert (family_id) on public.garden_water to authenticated;
create policy garden_water_select on public.garden_water for select to authenticated
  using (private.in_circle(family_id));
create policy garden_water_insert on public.garden_water for insert to authenticated
  with check (private.in_circle(family_id));

-- family_challenge: parents set it; the circle sees it.
grant select, delete on public.family_challenge to authenticated;
grant insert (family_id, title, target_days) on public.family_challenge to authenticated;
grant update (title, target_days) on public.family_challenge to authenticated;
create policy family_challenge_select on public.family_challenge for select to authenticated
  using (private.in_circle(family_id));
create policy family_challenge_insert on public.family_challenge for insert to authenticated
  with check (private.is_family_member(family_id));
create policy family_challenge_update on public.family_challenge for update to authenticated
  using (private.is_family_member(family_id)) with check (private.is_family_member(family_id));
create policy family_challenge_delete on public.family_challenge for delete to authenticated
  using (private.is_family_member(family_id));

-- challenge_check_in: the circle checks in; you can take back your own.
grant select, delete on public.challenge_check_in to authenticated;
grant insert (challenge_id, family_id) on public.challenge_check_in to authenticated;
create policy challenge_check_in_select on public.challenge_check_in for select to authenticated
  using (private.in_circle(family_id));
create policy challenge_check_in_insert on public.challenge_check_in for insert to authenticated
  with check (private.in_circle(family_id));
create policy challenge_check_in_delete on public.challenge_check_in for delete to authenticated
  using (coalesce(author_member_id, author_circle_member_id)
    in (private.my_member_id(family_id), private.my_circle_member_id(family_id)));

-- ---------------------------------------------------------------- functions for the app

-- Where the signed-in user belongs: as a parent, a circle member, or nowhere (no rows).
create or replace function public.my_circle()
returns table (family_id uuid, time_zone text, me_id uuid, me_name text, me_kind text, is_parent boolean)
language sql stable security definer set search_path = ''
as $$
  select m.family_id, f.time_zone, m.id, m.display_name, 'parent', true
    from public.member m join public.family f on f.id = m.family_id
    where m.user_id = auth.uid()
  union all
  select c.family_id, f.time_zone, c.id, c.display_name, c.kind, false
    from public.circle_member c join public.family f on f.id = c.family_id
    where c.user_id = auth.uid()
  limit 1;
$$;

-- Everyone in the circle, by name: parents (including a parent with no account yet) and members.
create or replace function public.circle_people(fid uuid)
returns table (id uuid, name text, kind text, is_parent boolean, is_me boolean)
language sql stable security definer set search_path = ''
as $$
  select m.id, m.display_name, 'parent', true, m.user_id is not distinct from auth.uid()
    from public.member m where m.family_id = fid and private.in_circle(fid)
  union all
  select c.id, c.display_name, c.kind, false, c.user_id = auth.uid()
    from public.circle_member c where c.family_id = fid and private.in_circle(fid);
$$;

-- The shared garden and the days anyone logged care, without showing the log itself.
-- Flowers: every logged entry, plus each water sent on a day that has at least one entry.
create or replace function public.circle_garden(fid uuid, since date)
returns table (flowers bigint, logged_days date[])
language sql stable security definer set search_path = ''
as $$
  with tz as (select f.time_zone from public.family f where f.id = fid and private.in_circle(fid)),
  days as (
    select distinct (c.done_at at time zone tz.time_zone)::date as day
    from public.completion c, tz where c.family_id = fid
  )
  select
    (select count(*) from public.completion c where c.family_id = fid)
      + (select count(*) from public.garden_water w where w.family_id = fid
           and w.day in (select day from days)),
    coalesce((select array_agg(day order by day) from days where day >= since), '{}')
  from tz;
$$;

-- What an invite link is for, so the page can greet the person. Nothing if it is not valid.
create or replace function public.circle_invite_preview(p_token text)
returns table (inviter_name text, label text, kind text)
language sql stable security definer set search_path = ''
as $$
  select coalesce(m.display_name, 'A parent'), i.label, i.kind
  from public.circle_invite i
  left join public.member m on m.id = i.created_by
  where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and i.used_at is null and i.expires_at > now();
$$;

-- Accepts an invite: adds the signed-in user to that family's circle and uses up the invite.
create or replace function public.join_circle(p_token text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_invite public.circle_invite%rowtype;
  v_member uuid;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if exists (select 1 from public.member where user_id = v_uid) then
    raise exception 'You already belong to a family';
  end if;
  if exists (select 1 from public.circle_member where user_id = v_uid) then
    raise exception 'You are already in a family circle';
  end if;
  if char_length(btrim(coalesce(p_display_name, ''))) not between 1 and 50 then
    raise exception 'Name must be 1 to 50 characters';
  end if;

  select * into v_invite from public.circle_invite
    where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
      and used_at is null and expires_at > now()
    for update;
  if not found then
    raise exception 'Invite not valid';
  end if;
  if (select count(*) from public.circle_member where family_id = v_invite.family_id) >= 10 then
    raise exception 'Circle is full';
  end if;

  insert into public.circle_member (family_id, user_id, display_name, kind, invited_by)
    values (v_invite.family_id, v_uid, btrim(p_display_name), v_invite.kind, v_invite.created_by)
    returning id into v_member;
  update public.circle_invite set used_at = now(), used_by = v_member where id = v_invite.id;
  return v_invite.family_id;
end;
$$;

revoke all on function public.my_circle(), public.circle_people(uuid), public.circle_garden(uuid, date),
  public.circle_invite_preview(text), public.join_circle(text, text) from public, anon;
grant execute on function public.my_circle(), public.circle_people(uuid), public.circle_garden(uuid, date),
  public.circle_invite_preview(text), public.join_circle(text, text) to authenticated;
