-- Milestone 2.5: game settings, expenses, settle-ups, personal badges and care time.
-- Additive only, so the milestone 2 app keeps working while this is applied.
--
-- XP, levels, points, weekly awards and demerits are worked out from completions and items
-- when a screen is drawn. They are never stored, and nothing here touches the completion table.

-- ---------------------------------------------------------------- family and member settings

alter table public.family
  add column weekly_goal integer not null default 40 check (weekly_goal between 1 and 500),
  add column late_window_minutes integer not null default 10 check (late_window_minutes in (5, 10, 15)),
  add column demerits_on boolean not null default true,
  -- The split of shared expenses: expense_split_member pays expense_split_percent, the other parent the rest.
  -- Null member means 50/50.
  add column expense_split_member_id uuid references public.member (id) on delete set null,
  add column expense_split_percent integer not null default 50 check (expense_split_percent in (40, 50, 60)),
  add column currency text not null default 'CAD' check (currency ~ '^[A-Z]{3}$');

grant update (weekly_goal, late_window_minutes, demerits_on, expense_split_member_id,
  expense_split_percent, currency) on public.family to authenticated;

create or replace function private.check_family()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not private.member_in_family(new.id, new.expense_split_member_id) then
    raise exception 'Split parent must belong to the same family';
  end if;
  return new;
end;
$$;
create trigger family_check before insert or update on public.family
  for each row execute function private.check_family();

alter table public.member
  add column competition_opt_in boolean not null default false,
  -- When friendly competition was last switched on. Set by the server; null while off.
  -- The head-to-head season counts only weeks after both parents switched it on (H2H-5).
  add column competition_since timestamptz,
  add column color text check (color is null or color in ('teal', 'orange', 'blue', 'purple', 'green', 'pink'));

grant update (competition_opt_in, color) on public.member to authenticated;

-- Each parent switches friendly competition on or off for themselves only.
-- A placeholder parent cannot sign in, so it can never be switched on for them.
create or replace function private.check_member_opt_in()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.competition_opt_in is distinct from old.competition_opt_in
     and (old.user_id is null or old.user_id is distinct from auth.uid()) then
    raise exception 'Only you can switch friendly competition on or off for yourself';
  end if;
  if new.competition_opt_in is distinct from old.competition_opt_in then
    new.competition_since := case when new.competition_opt_in then now() else null end;
  else
    new.competition_since := old.competition_since;
  end if;
  return new;
end;
$$;
create trigger member_opt_in_check before update on public.member
  for each row execute function private.check_member_opt_in();

-- ---------------------------------------------------------------- expenses

create table public.expense (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  -- Whole cents in the family's currency. Up to 100,000.00.
  amount_cents integer not null check (amount_cents between 1 and 10000000),
  category text not null check (category in ('activity', 'school', 'clothing', 'food', 'care', 'other')),
  child_ids uuid[] not null default '{}',
  paid_by_member_id uuid not null references public.member (id) on delete cascade,
  spent_on date not null,
  description text check (description is null or char_length(description) <= 80),
  -- The family's split when the expense was logged, so a later change only affects later expenses.
  split_member_id uuid references public.member (id) on delete set null,
  split_percent integer not null default 50 check (split_percent in (40, 50, 60)),
  created_by uuid not null references public.member (id) on delete cascade,
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index expense_family_spent_idx on public.expense (family_id, spent_on desc);

create or replace function private.stamp_expense()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_member uuid;
  v_percent integer;
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.edited_at := null;
    select f.expense_split_member_id, f.expense_split_percent into v_member, v_percent
      from public.family f where f.id = new.family_id;
    new.split_member_id := v_member;
    new.split_percent := coalesce(v_percent, 50);
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.split_member_id := old.split_member_id;
    new.split_percent := old.split_percent;
    new.edited_at := now();
  end if;
  if not private.children_in_family(new.family_id, new.child_ids) then
    raise exception 'Children must belong to the same family';
  end if;
  if not private.member_in_family(new.family_id, new.paid_by_member_id) then
    raise exception 'Parent must belong to the same family';
  end if;
  return new;
end;
$$;
create trigger expense_stamp before insert or update on public.expense
  for each row execute function private.stamp_expense();

-- ---------------------------------------------------------------- settle-ups

-- A record that one parent paid the other back. Copaire never moves money.
create table public.settlement (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  amount_cents integer not null check (amount_cents between 1 and 10000000),
  from_member_id uuid not null references public.member (id) on delete cascade,
  to_member_id uuid not null references public.member (id) on delete cascade,
  settled_on date not null,
  created_by uuid not null references public.member (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (from_member_id <> to_member_id)
);
create index settlement_family_idx on public.settlement (family_id, settled_on desc);

create or replace function private.check_settlement()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.created_at := now();
  if not private.member_in_family(new.family_id, new.from_member_id)
     or not private.member_in_family(new.family_id, new.to_member_id) then
    raise exception 'Parents must belong to the same family';
  end if;
  return new;
end;
$$;
create trigger settlement_check before insert on public.settlement
  for each row execute function private.check_settlement();

-- ---------------------------------------------------------------- personal badges

-- The date a badge was earned, stored once, so it is never earned twice or lost later.
create table public.badge_award (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  member_id uuid not null references public.member (id) on delete cascade,
  badge_key text not null check (badge_key ~ '^[a-z0-9_]{1,40}$'),
  earned_at timestamptz not null default now(),
  unique (member_id, badge_key)
);

create or replace function private.stamp_badge()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.earned_at := now();
  return new;
end;
$$;
create trigger badge_award_stamp before insert on public.badge_award
  for each row execute function private.stamp_badge();

-- ---------------------------------------------------------------- care time

create table public.care_session (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  member_id uuid not null references public.member (id) on delete cascade,
  child_ids uuid[] not null default '{}',
  -- Both set by the server: started when the row is saved, ended when ended_at is first set.
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  check (ended_at is null or ended_at >= started_at)
);
-- One running timer per parent.
create unique index care_session_running_key on public.care_session (member_id) where ended_at is null;
create index care_session_family_idx on public.care_session (family_id, started_at desc);

create or replace function private.stamp_care_session()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.started_at := now();
    new.ended_at := null;
  else
    new.started_at := old.started_at;
    new.member_id := old.member_id;
    if old.ended_at is not null then
      new.ended_at := old.ended_at;
    elsif new.ended_at is not null then
      new.ended_at := now();
    end if;
  end if;
  if not private.children_in_family(new.family_id, new.child_ids) then
    raise exception 'Children must belong to the same family';
  end if;
  return new;
end;
$$;
create trigger care_session_stamp before insert or update on public.care_session
  for each row execute function private.stamp_care_session();

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------- row-level security

alter table public.expense enable row level security;
alter table public.settlement enable row level security;
alter table public.badge_award enable row level security;
alter table public.care_session enable row level security;

revoke all on public.expense, public.settlement, public.badge_award, public.care_session
  from anon, authenticated;

-- expense: the family can read; only the person who logged it can change or remove it.
grant select, insert, delete on public.expense to authenticated;
grant update (amount_cents, category, child_ids, paid_by_member_id, spent_on, description)
  on public.expense to authenticated;
create policy expense_select on public.expense for select to authenticated
  using (private.is_family_member(family_id));
create policy expense_insert on public.expense for insert to authenticated
  with check (private.is_family_member(family_id)
    and created_by = private.my_member_id(family_id));
create policy expense_update on public.expense for update to authenticated
  using (created_by = private.my_member_id(family_id))
  with check (created_by = private.my_member_id(family_id));
create policy expense_delete on public.expense for delete to authenticated
  using (created_by = private.my_member_id(family_id));

-- settlement: the family can read; the person who recorded it can remove it. Never edited.
grant select, insert, delete on public.settlement to authenticated;
create policy settlement_select on public.settlement for select to authenticated
  using (private.is_family_member(family_id));
create policy settlement_insert on public.settlement for insert to authenticated
  with check (private.is_family_member(family_id)
    and created_by = private.my_member_id(family_id));
create policy settlement_delete on public.settlement for delete to authenticated
  using (created_by = private.my_member_id(family_id));

-- badge_award: private to the parent who earned it. Never changed or removed.
grant select, insert on public.badge_award to authenticated;
create policy badge_award_select on public.badge_award for select to authenticated
  using (member_id = private.my_member_id(family_id));
create policy badge_award_insert on public.badge_award for insert to authenticated
  with check (member_id = private.my_member_id(family_id));

-- care_session: a factual log entry, so the family can read it; only its parent records,
-- stops, changes or removes it. Totals are shown only to that parent (and in head-to-head).
grant select, insert, delete on public.care_session to authenticated;
grant update (child_ids, ended_at) on public.care_session to authenticated;
create policy care_session_select on public.care_session for select to authenticated
  using (private.is_family_member(family_id));
create policy care_session_insert on public.care_session for insert to authenticated
  with check (member_id = private.my_member_id(family_id));
create policy care_session_update on public.care_session for update to authenticated
  using (member_id = private.my_member_id(family_id))
  with check (member_id = private.my_member_id(family_id));
create policy care_session_delete on public.care_session for delete to authenticated
  using (member_id = private.my_member_id(family_id));
