-- Milestone 1: families, members, children, one-off items and completions.
-- Every table has row-level security: rows are visible only to members of the same family.

-- Helpers live in a schema the public API does not expose.
create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------- tables

create table public.family (
  id uuid primary key default gen_random_uuid(),
  time_zone text not null default 'America/Toronto'
    check (char_length(time_zone) between 1 and 64),
  created_at timestamptz not null default now()
);

create table public.member (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  -- Null for a placeholder parent who has no account.
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 50),
  role text not null default 'parent' check (role = 'parent'),
  created_at timestamptz not null default now()
);
-- Version 1: one family per signed-in user.
create unique index member_user_id_key on public.member (user_id) where user_id is not null;
create index member_family_id_idx on public.member (family_id);

create table public.child (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  -- First name or nickname only.
  name text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);
create index child_family_id_idx on public.child (family_id);

create table public.item (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  category text not null check (category in (
    'pick_up', 'drop_off', 'meal', 'bedtime', 'homework', 'appointment',
    'school_event', 'activity', 'sick_day', 'shopping', 'other')),
  title text check (title is null or char_length(title) <= 80),
  child_ids uuid[] not null default '{}',
  starts_at timestamptz not null,
  responsible_member_id uuid references public.member (id) on delete set null,
  note text check (note is null or char_length(note) <= 500),
  -- Used from milestone 2. Always null in milestone 1.
  recurrence_rule text,
  created_by uuid references public.member (id) on delete set null,
  created_at timestamptz not null default now()
);
create index item_family_starts_idx on public.item (family_id, starts_at);

create table public.completion (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  -- Null for a quick-add. An item can be completed once.
  item_id uuid references public.item (id) on delete set null,
  category text not null check (category in (
    'pick_up', 'drop_off', 'meal', 'bedtime', 'homework', 'appointment',
    'school_event', 'activity', 'sick_day', 'shopping', 'other')),
  child_ids uuid[] not null default '{}',
  done_by_member_id uuid references public.member (id) on delete set null,
  -- Always set by the server; see trigger below.
  done_at timestamptz not null default now(),
  scheduled_for timestamptz,
  note text check (note is null or char_length(note) <= 500),
  edited_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index completion_item_id_key on public.completion (item_id) where item_id is not null;
create index completion_family_done_idx on public.completion (family_id, done_at desc);

-- ---------------------------------------------------------------- helpers

-- True when the signed-in user is a member of the family.
create or replace function private.is_family_member(fid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.member m
    where m.family_id = fid and m.user_id = auth.uid()
  );
$$;

-- The signed-in user's member id in the family, or null.
create or replace function private.my_member_id(fid uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select m.id from public.member m
  where m.family_id = fid and m.user_id = auth.uid()
  limit 1;
$$;

-- True when every id belongs to a child in the family.
create or replace function private.children_in_family(fid uuid, ids uuid[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_length(ids, 1), 0) = (
    select count(*) from public.child c where c.family_id = fid and c.id = any (ids)
  );
$$;

create or replace function private.member_in_family(fid uuid, mid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select mid is null or exists (
    select 1 from public.member m where m.id = mid and m.family_id = fid
  );
$$;

create or replace function private.item_in_family(fid uuid, iid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select iid is null or exists (
    select 1 from public.item i where i.id = iid and i.family_id = fid
  );
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------- integrity triggers

-- Items may only point at children and members of their own family.
create or replace function private.check_item()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not private.children_in_family(new.family_id, new.child_ids) then
    raise exception 'Children must belong to the same family';
  end if;
  if not private.member_in_family(new.family_id, new.responsible_member_id) then
    raise exception 'Responsible parent must belong to the same family';
  end if;
  if not private.member_in_family(new.family_id, new.created_by) then
    raise exception 'Creator must belong to the same family';
  end if;
  return new;
end;
$$;
create trigger item_check before insert or update on public.item
  for each row execute function private.check_item();

-- Completion times come from the server, never the device, and never change.
create or replace function private.stamp_completion()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.done_at := now();
    new.created_at := now();
    new.edited_at := null;
  else
    new.done_at := old.done_at;
    new.created_at := old.created_at;
    new.edited_at := now();
  end if;
  if not private.children_in_family(new.family_id, new.child_ids) then
    raise exception 'Children must belong to the same family';
  end if;
  if not private.member_in_family(new.family_id, new.done_by_member_id) then
    raise exception 'Parent must belong to the same family';
  end if;
  if not private.item_in_family(new.family_id, new.item_id) then
    raise exception 'Item must belong to the same family';
  end if;
  return new;
end;
$$;
create trigger completion_stamp before insert or update on public.completion
  for each row execute function private.stamp_completion();

-- ---------------------------------------------------------------- row-level security

alter table public.family enable row level security;
alter table public.member enable row level security;
alter table public.child enable row level security;
alter table public.item enable row level security;
alter table public.completion enable row level security;

-- Start from nothing, then grant exactly what the app needs. Anonymous visitors get nothing.
revoke all on public.family, public.member, public.child, public.item, public.completion
  from anon, authenticated;

-- family: read and change your own family. Created only through create_family().
grant select on public.family to authenticated;
grant update (time_zone) on public.family to authenticated;
create policy family_select on public.family for select to authenticated
  using (private.is_family_member(id));
create policy family_update on public.family for update to authenticated
  using (private.is_family_member(id)) with check (private.is_family_member(id));

-- member: read your family's members; add placeholders; rename.
grant select, insert on public.member to authenticated;
grant update (display_name) on public.member to authenticated;
create policy member_select on public.member for select to authenticated
  using (private.is_family_member(family_id));
create policy member_insert_placeholder on public.member for insert to authenticated
  with check (private.is_family_member(family_id) and user_id is null);
create policy member_update on public.member for update to authenticated
  using (private.is_family_member(family_id)) with check (private.is_family_member(family_id));

-- child
grant select, insert, delete on public.child to authenticated;
grant update (name) on public.child to authenticated;
create policy child_select on public.child for select to authenticated
  using (private.is_family_member(family_id));
create policy child_insert on public.child for insert to authenticated
  with check (private.is_family_member(family_id));
create policy child_update on public.child for update to authenticated
  using (private.is_family_member(family_id)) with check (private.is_family_member(family_id));
create policy child_delete on public.child for delete to authenticated
  using (private.is_family_member(family_id));

-- item
grant select, insert, delete on public.item to authenticated;
grant update (category, title, child_ids, starts_at, responsible_member_id, note, recurrence_rule)
  on public.item to authenticated;
create policy item_select on public.item for select to authenticated
  using (private.is_family_member(family_id));
create policy item_insert on public.item for insert to authenticated
  with check (private.is_family_member(family_id)
    and created_by = private.my_member_id(family_id));
create policy item_update on public.item for update to authenticated
  using (private.is_family_member(family_id)) with check (private.is_family_member(family_id));
create policy item_delete on public.item for delete to authenticated
  using (private.is_family_member(family_id));

-- completion: the family can read; only the person who did it can record, edit or remove it.
grant select, insert, delete on public.completion to authenticated;
grant update (category, child_ids, note) on public.completion to authenticated;
create policy completion_select on public.completion for select to authenticated
  using (private.is_family_member(family_id));
create policy completion_insert on public.completion for insert to authenticated
  with check (private.is_family_member(family_id)
    and done_by_member_id = private.my_member_id(family_id));
create policy completion_update on public.completion for update to authenticated
  using (done_by_member_id = private.my_member_id(family_id))
  with check (done_by_member_id = private.my_member_id(family_id));
create policy completion_delete on public.completion for delete to authenticated
  using (done_by_member_id = private.my_member_id(family_id));

-- ---------------------------------------------------------------- setup

-- First-run setup in one step: family, you, your children, and an optional placeholder parent.
create or replace function public.create_family(
  p_time_zone text,
  p_display_name text,
  p_children text[],
  p_other_parent_name text default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_family uuid;
  v_name text;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if exists (select 1 from public.member where user_id = v_uid) then
    raise exception 'You already belong to a family';
  end if;
  if coalesce(array_length(p_children, 1), 0) = 0 then
    raise exception 'Add at least one child';
  end if;

  insert into public.family (time_zone) values (coalesce(nullif(btrim(p_time_zone), ''), 'America/Toronto'))
    returning id into v_family;
  insert into public.member (family_id, user_id, display_name)
    values (v_family, v_uid, btrim(p_display_name));
  foreach v_name in array p_children loop
    if nullif(btrim(v_name), '') is not null then
      insert into public.child (family_id, name) values (v_family, btrim(v_name));
    end if;
  end loop;
  if nullif(btrim(coalesce(p_other_parent_name, '')), '') is not null then
    insert into public.member (family_id, user_id, display_name)
      values (v_family, null, btrim(p_other_parent_name));
  end if;
  return v_family;
end;
$$;
revoke all on function public.create_family(text, text, text[], text) from public, anon;
grant execute on function public.create_family(text, text, text[], text) to authenticated;
