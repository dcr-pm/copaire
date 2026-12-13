-- Rewards: each parent's own list of treats in three tiers, plus one top prize they choose
-- when they reach it. Private to the parent who owns them: the other parent never sees
-- another parent's rewards, flowers or claims, so nothing can be compared.
--
-- Earning: every entry a parent logs puts one flower in their own jar. Claiming a reward
-- spends flowers. The cost of each tier is fixed here, and the database checks the jar
-- before it accepts a claim, so the device can't change a price or skip the check.

create table public.reward (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  member_id uuid not null references public.member (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 60),
  tier text not null check (tier in ('small', 'medium', 'big')),
  created_at timestamptz not null default now()
);
create index reward_member_idx on public.reward (member_id);

create table public.reward_claim (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  member_id uuid not null references public.member (id) on delete cascade,
  -- Copied from the reward, so the record stays when a reward is edited or removed.
  title text not null check (char_length(btrim(title)) between 1 and 60),
  tier text not null check (tier in ('small', 'medium', 'big', 'anything')),
  cost integer not null check (cost > 0),
  claimed_at timestamptz not null default now()
);
create index reward_claim_member_idx on public.reward_claim (member_id, claimed_at desc);

-- Marks a parent whose starter rewards were added, so removing them all doesn't bring them back.
alter table public.member add column rewards_seeded boolean not null default false;

-- ---------------------------------------------------------------- helpers

create or replace function private.reward_cost(tier text)
returns integer
language sql immutable set search_path = ''
as $$
  select case tier when 'small' then 10 when 'medium' then 30 when 'big' then 75 when 'anything' then 250 end;
$$;

-- Flowers in a parent's jar: their logged entries, less what they have spent.
create or replace function private.jar_balance(mid uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select (select count(*) from public.completion c where c.done_by_member_id = mid)::int
       - coalesce((select sum(r.cost) from public.reward_claim r where r.member_id = mid), 0)::int;
$$;

revoke all on function private.reward_cost(text), private.jar_balance(uuid) from public;
grant execute on function private.reward_cost(text), private.jar_balance(uuid) to authenticated;

-- ---------------------------------------------------------------- integrity triggers

create or replace function private.stamp_reward()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.member_id := private.my_member_id(new.family_id);
    new.created_at := now();
    if new.member_id is null then
      raise exception 'Only a parent can add rewards';
    end if;
    if (select count(*) from public.reward r where r.member_id = new.member_id) >= 30 then
      raise exception 'Too many rewards';
    end if;
  else
    new.member_id := old.member_id;
    new.family_id := old.family_id;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
create trigger reward_stamp before insert or update on public.reward
  for each row execute function private.stamp_reward();

-- Price, owner and time come from the server. A claim needs enough flowers in the jar.
create or replace function private.stamp_claim()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.member_id := private.my_member_id(new.family_id);
  if new.member_id is null then
    raise exception 'Only a parent can claim rewards';
  end if;
  new.cost := private.reward_cost(new.tier);
  new.claimed_at := now();
  -- One claim at a time per parent, so two taps can't both spend the same flowers.
  perform pg_advisory_xact_lock(hashtext(new.member_id::text));
  if private.jar_balance(new.member_id) < new.cost then
    raise exception 'Not enough flowers yet';
  end if;
  return new;
end;
$$;
create trigger reward_claim_stamp before insert on public.reward_claim
  for each row execute function private.stamp_claim();

-- ---------------------------------------------------------------- row-level security

alter table public.reward enable row level security;
alter table public.reward_claim enable row level security;
revoke all on public.reward, public.reward_claim from anon, authenticated;

-- reward: yours alone.
grant select, delete on public.reward to authenticated;
grant insert (family_id, title, tier) on public.reward to authenticated;
grant update (title, tier) on public.reward to authenticated;
create policy reward_select on public.reward for select to authenticated
  using (member_id = private.my_member_id(family_id));
create policy reward_insert on public.reward for insert to authenticated
  with check (private.is_family_member(family_id));
create policy reward_update on public.reward for update to authenticated
  using (member_id = private.my_member_id(family_id))
  with check (member_id = private.my_member_id(family_id));
create policy reward_delete on public.reward for delete to authenticated
  using (member_id = private.my_member_id(family_id));

-- reward_claim: yours alone. Undo is allowed for a mistaken claim.
grant select, delete on public.reward_claim to authenticated;
grant insert (family_id, title, tier) on public.reward_claim to authenticated;
create policy reward_claim_select on public.reward_claim for select to authenticated
  using (member_id = private.my_member_id(family_id));
create policy reward_claim_insert on public.reward_claim for insert to authenticated
  with check (private.is_family_member(family_id));
create policy reward_claim_delete on public.reward_claim for delete to authenticated
  using (member_id = private.my_member_id(family_id));

-- ---------------------------------------------------------------- starter rewards

-- Adds the starter list once for the signed-in parent. A mix of ideas, all editable.
create or replace function public.seed_my_rewards()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_member public.member%rowtype;
begin
  select * into v_member from public.member where user_id = auth.uid() for update;
  if not found or v_member.rewards_seeded then
    return;
  end if;
  insert into public.reward (family_id, member_id, title, tier)
  select v_member.family_id, v_member.id, t.title, t.tier
  from (values
    ('A foot massage', 'small'),
    ('A lie-in', 'small'),
    ('A coffee out on my own', 'small'),
    ('Breakfast in bed', 'medium'),
    ('A day off laundry', 'medium'),
    ('A drink with friends', 'medium'),
    ('A day at the garage', 'medium'),
    ('A spa day', 'big'),
    ('A golf day', 'big')
  ) as t (title, tier);
  update public.member set rewards_seeded = true where id = v_member.id;
end;
$$;
revoke all on function public.seed_my_rewards() from public, anon;
grant execute on function public.seed_my_rewards() to authenticated;
