-- Thank-yous: when a parent claims a treat, the other parent sees what they earned
-- ("Sam earned a lie-in") and can say thanks, or turn the thanks into a gift
-- ("I'll take the morning so you can sleep in"). One claim at a time: jars, lists and
-- costs stay private, and nothing shows totals side by side.

create table public.claim_thanks (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  claim_id uuid not null references public.reward_claim (id) on delete cascade,
  from_member_id uuid not null references public.member (id) on delete cascade,
  gift text check (gift is null or char_length(btrim(gift)) between 1 and 120),
  created_at timestamptz not null default now(),
  unique (claim_id, from_member_id)
);
create index claim_thanks_claim_idx on public.claim_thanks (claim_id);

-- Who claimed something, read past the owner-only rule on reward_claim. Server use only.
create or replace function private.claim_owner(cid uuid)
returns table (family_id uuid, member_id uuid)
language sql stable security definer set search_path = ''
as $$
  select c.family_id, c.member_id from public.reward_claim c where c.id = cid;
$$;
revoke all on function private.claim_owner(uuid) from public;
grant execute on function private.claim_owner(uuid) to authenticated;

create or replace function private.stamp_thanks()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_owner record;
begin
  new.from_member_id := private.my_member_id(new.family_id);
  new.created_at := now();
  new.gift := nullif(btrim(coalesce(new.gift, '')), '');
  if new.from_member_id is null then
    raise exception 'Only a parent can say thanks';
  end if;
  select * into v_owner from private.claim_owner(new.claim_id);
  if v_owner.member_id is null or v_owner.family_id <> new.family_id then
    raise exception 'That treat is not in your family';
  end if;
  if v_owner.member_id = new.from_member_id then
    raise exception 'You cannot thank yourself';
  end if;
  return new;
end;
$$;
create trigger claim_thanks_stamp before insert on public.claim_thanks
  for each row execute function private.stamp_thanks();

alter table public.claim_thanks enable row level security;
revoke all on public.claim_thanks from anon, authenticated;
grant select, delete on public.claim_thanks to authenticated;
grant insert (family_id, claim_id, gift) on public.claim_thanks to authenticated;

-- Seen by the parent who sent it and the parent who earned the treat.
create policy claim_thanks_select on public.claim_thanks for select to authenticated using (
  from_member_id = private.my_member_id(family_id)
  or exists (
    select 1 from public.reward_claim c
    where c.id = claim_id and c.member_id = private.my_member_id(family_id)
  )
);
create policy claim_thanks_insert on public.claim_thanks for insert to authenticated
  with check (private.is_family_member(family_id));
-- The sender can take it back.
create policy claim_thanks_delete on public.claim_thanks for delete to authenticated
  using (from_member_id = private.my_member_id(family_id));

-- Treats the other parent(s) claimed in the last two weeks, newest first, with whether
-- I've thanked them. No costs and no jar balances.
create or replace function public.treats_to_thank(fid uuid)
returns table (
  claim_id uuid,
  earned_by text,
  title text,
  tier text,
  claimed_at timestamptz,
  thanked_at timestamptz,
  gift text
)
language sql stable security definer set search_path = ''
as $$
  select c.id, m.display_name, c.title, c.tier, c.claimed_at, t.created_at, t.gift
  from public.reward_claim c
  join public.member m on m.id = c.member_id
  left join public.claim_thanks t on t.claim_id = c.id and t.from_member_id = private.my_member_id(fid)
  where c.family_id = fid
    and private.is_family_member(fid)
    and c.member_id <> private.my_member_id(fid)
    and c.claimed_at > now() - interval '14 days'
  order by c.claimed_at desc
  limit 20;
$$;
revoke all on function public.treats_to_thank(uuid) from public, anon;
grant execute on function public.treats_to_thank(uuid) to authenticated;
