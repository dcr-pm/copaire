-- Plans: ready-made planners (a holiday split, back to school, summer handoffs, a care
-- schedule) that create ordinary dated items, grouped so they can be sent as one.
--
-- Plan links: a parent sends one plan to the other parent, who opens it without an account
-- and says "Looks good" or asks for a change. Same rules as every share link: a long random
-- token, only its hash stored, an expiry, and access to that one plan only. If the sender
-- allows it, the link can also be used once to join the family as a parent.

create table public.plan (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  kind text not null check (kind in ('holiday', 'school', 'summer', 'care')),
  title text not null check (char_length(btrim(title)) between 1 and 60),
  starts_on date not null,
  ends_on date not null,
  created_by uuid references public.member (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on <= starts_on + 400)
);
create index plan_family_idx on public.plan (family_id, starts_on desc);

alter table public.item add column plan_id uuid references public.plan (id) on delete cascade;
create index item_plan_idx on public.item (plan_id) where plan_id is not null;

create table public.plan_link (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  plan_id uuid not null references public.plan (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- Whether the link may be used, once, to join the family as a parent.
  allow_join boolean not null default false,
  -- The placeholder parent the joiner becomes, so their name and items carry over.
  for_member_id uuid references public.member (id) on delete set null,
  created_by uuid references public.member (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  response text check (response in ('looks_good', 'change')),
  response_note text check (response_note is null or char_length(response_note) <= 300),
  responded_at timestamptz,
  joined_by uuid references public.member (id) on delete set null,
  revoked_at timestamptz
);
create index plan_link_plan_idx on public.plan_link (plan_id);

-- ---------------------------------------------------------------- integrity triggers

create or replace function private.stamp_plan()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := private.my_member_id(new.family_id);
    new.created_at := now();
    if new.created_by is null then
      raise exception 'Only a parent can add plans';
    end if;
    if (select count(*) from public.plan p where p.family_id = new.family_id) >= 100 then
      raise exception 'Too many plans';
    end if;
  else
    new.family_id := old.family_id;
    new.kind := old.kind;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
create trigger plan_stamp before insert or update on public.plan
  for each row execute function private.stamp_plan();

-- An item can only belong to a plan of its own family.
create or replace function private.check_item_plan()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.plan_id is not null
     and not exists (select 1 from public.plan p where p.id = new.plan_id and p.family_id = new.family_id) then
    raise exception 'Plan must belong to the same family';
  end if;
  return new;
end;
$$;
create trigger item_plan_check before insert or update of plan_id on public.item
  for each row execute function private.check_item_plan();

create or replace function private.stamp_plan_link()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := private.my_member_id(new.family_id);
    if new.created_by is null then
      raise exception 'Only a parent can send a plan';
    end if;
    if not exists (select 1 from public.plan p where p.id = new.plan_id and p.family_id = new.family_id) then
      raise exception 'Plan must belong to the same family';
    end if;
    if new.for_member_id is not null and not exists (
      select 1 from public.member m
      where m.id = new.for_member_id and m.family_id = new.family_id and m.user_id is null
    ) then
      raise exception 'Only a parent without an account can be invited';
    end if;
    if (select count(*) from public.plan_link l
        where l.plan_id = new.plan_id and l.revoked_at is null and l.expires_at > now()) >= 5 then
      raise exception 'Too many open links';
    end if;
    new.created_at := now();
    new.expires_at := now() + interval '30 days';
    new.response := null;
    new.response_note := null;
    new.responded_at := null;
    new.joined_by := null;
    new.revoked_at := null;
  elsif current_user in ('authenticated', 'anon') then
    -- Parents can only switch a link off. Everything else is kept. The link's own
    -- functions below (which run as the owner) record answers and joins.
    new := old;
    new.revoked_at := coalesce(old.revoked_at, now());
  end if;
  return new;
end;
$$;
create trigger plan_link_stamp before insert or update on public.plan_link
  for each row execute function private.stamp_plan_link();

-- ---------------------------------------------------------------- row-level security

alter table public.plan enable row level security;
alter table public.plan_link enable row level security;
revoke all on public.plan, public.plan_link from anon, authenticated;

grant select, delete on public.plan to authenticated;
grant insert (family_id, kind, title, starts_on, ends_on) on public.plan to authenticated;
grant update (title) on public.plan to authenticated;
create policy plan_select on public.plan for select to authenticated using (private.is_family_member(family_id));
create policy plan_insert on public.plan for insert to authenticated with check (private.is_family_member(family_id));
create policy plan_update on public.plan for update to authenticated
  using (private.is_family_member(family_id)) with check (private.is_family_member(family_id));
create policy plan_delete on public.plan for delete to authenticated using (private.is_family_member(family_id));

grant select on public.plan_link to authenticated;
grant insert (family_id, plan_id, token_hash, allow_join, for_member_id) on public.plan_link to authenticated;
grant update (revoked_at) on public.plan_link to authenticated;
create policy plan_link_select on public.plan_link for select to authenticated using (private.is_family_member(family_id));
create policy plan_link_insert on public.plan_link for insert to authenticated with check (private.is_family_member(family_id));
create policy plan_link_update on public.plan_link for update to authenticated
  using (private.is_family_member(family_id)) with check (private.is_family_member(family_id));

-- ---------------------------------------------------------------- opening a link

create or replace function private.open_plan_link(p_token text)
returns public.plan_link
language sql stable security definer set search_path = ''
as $$
  select * from public.plan_link
  where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
    and revoked_at is null and expires_at > now();
$$;
revoke all on function private.open_plan_link(text) from public;

-- What the other parent sees: the one plan, its items, and first names only.
create or replace function public.plan_link_view(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_link public.plan_link;
  v_plan public.plan%rowtype;
begin
  v_link := private.open_plan_link(p_token);
  if v_link.id is null then
    return null;
  end if;
  select * into v_plan from public.plan where id = v_link.plan_id;
  return jsonb_build_object(
    'title', v_plan.title,
    'kind', v_plan.kind,
    'starts_on', v_plan.starts_on,
    'ends_on', v_plan.ends_on,
    'time_zone', (select f.time_zone from public.family f where f.id = v_plan.family_id),
    'sender', (select m.display_name from public.member m where m.id = v_link.created_by),
    'for_name', (select m.display_name from public.member m where m.id = v_link.for_member_id),
    'allow_join', v_link.allow_join and v_link.joined_by is null,
    'joined', v_link.joined_by is not null,
    'response', v_link.response,
    'response_note', v_link.response_note,
    'expires_at', v_link.expires_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', i.title,
        'category', i.category,
        'starts_at', i.starts_at,
        'who', (select m.display_name from public.member m where m.id = i.responsible_member_id),
        'children', (select coalesce(jsonb_agg(c.name order by c.created_at), '[]'::jsonb)
                     from public.child c where c.id = any (i.child_ids))
      ) order by i.starts_at)
      from public.item i where i.plan_id = v_plan.id
    ), '[]'::jsonb)
  );
end;
$$;

-- The other parent's answer. They can change it until the link expires.
create or replace function public.plan_link_respond(p_token text, p_response text, p_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_link public.plan_link;
begin
  if p_response not in ('looks_good', 'change') then
    raise exception 'Choose a response';
  end if;
  if p_note is not null and char_length(p_note) > 300 then
    raise exception 'Keep the note under 300 characters';
  end if;
  v_link := private.open_plan_link(p_token);
  if v_link.id is null then
    raise exception 'Link not valid';
  end if;
  update public.plan_link
    set response = p_response, response_note = nullif(btrim(coalesce(p_note, '')), ''), responded_at = now()
    where id = v_link.id;
end;
$$;

-- Joins the family as a parent from a link that allows it. Works once.
create or replace function public.join_family_by_plan(p_token text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_link public.plan_link;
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
  v_link := private.open_plan_link(p_token);
  if v_link.id is null or not v_link.allow_join or v_link.joined_by is not null then
    raise exception 'Link not valid';
  end if;
  perform 1 from public.plan_link where id = v_link.id for update;

  if v_link.for_member_id is not null
     and exists (select 1 from public.member where id = v_link.for_member_id and user_id is null) then
    update public.member set user_id = v_uid, display_name = btrim(p_display_name)
      where id = v_link.for_member_id
      returning id into v_member;
  else
    if (select count(*) from public.member where family_id = v_link.family_id) >= 4 then
      raise exception 'Family is full';
    end if;
    insert into public.member (family_id, user_id, display_name)
      values (v_link.family_id, v_uid, btrim(p_display_name))
      returning id into v_member;
  end if;

  update public.plan_link set joined_by = v_member where id = v_link.id;
  return v_link.family_id;
end;
$$;

revoke all on function public.plan_link_view(text), public.plan_link_respond(text, text, text),
  public.join_family_by_plan(text, text) from public;
grant execute on function public.plan_link_view(text), public.plan_link_respond(text, text, text) to anon, authenticated;
grant execute on function public.join_family_by_plan(text, text) to authenticated;
