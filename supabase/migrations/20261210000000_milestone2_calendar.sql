-- Milestone 2: repeating items, skipping, and changes to one occurrence.
-- Additive only, so the milestone 1 app keeps working while this is applied.
--
-- How repeating items are stored:
--   * A "series" is an item with a recurrence_rule. Its starts_at is the first occurrence,
--     and its local time of day is the time of every occurrence. A series is never shown itself.
--   * Occurrences are worked out from the rule when a screen is drawn. Nothing is stored for them
--     until something happens to one: it is marked done, skipped, removed, or changed.
--     Then an "occurrence row" is saved: an item with series_id and occurrence_date set.

alter table public.item
  add column series_id uuid references public.item (id) on delete cascade,
  add column occurrence_date date,
  add column status text not null default 'planned'
    check (status in ('planned', 'skipped', 'cancelled'));

-- Weekly on chosen days, with an optional last date: FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270630
alter table public.item
  add constraint item_recurrence_rule_format check (
    recurrence_rule is null or recurrence_rule ~
      '^FREQ=WEEKLY;BYDAY=(MO|TU|WE|TH|FR|SA|SU)(,(MO|TU|WE|TH|FR|SA|SU)){0,6}(;UNTIL=[0-9]{8})?$'),
  -- An occurrence row always says which date of its series it stands for, and is never a series itself.
  add constraint item_occurrence_shape check (
    (series_id is null and occurrence_date is null)
    or (series_id is not null and occurrence_date is not null and recurrence_rule is null));

create unique index item_series_occurrence_key on public.item (series_id, occurrence_date)
  where series_id is not null;
create index item_family_series_idx on public.item (family_id) where recurrence_rule is not null;

-- True when the id is a series in the family.
create or replace function private.series_in_family(fid uuid, sid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select sid is null or exists (
    select 1 from public.item i
    where i.id = sid and i.family_id = fid and i.recurrence_rule is not null
  );
$$;
revoke all on function private.series_in_family(uuid, uuid) from public;
grant execute on function private.series_in_family(uuid, uuid) to authenticated;

-- Same checks as before, plus: an occurrence row must point at a series in its own family.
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
  if not private.series_in_family(new.family_id, new.series_id) then
    raise exception 'Series must belong to the same family';
  end if;
  return new;
end;
$$;

-- Let the app skip, remove, move occurrences to a new series ("this and future ones"),
-- and turn an occurrence into a one-off item when an item stops repeating.
grant update (status, series_id, occurrence_date) on public.item to authenticated;

-- Completions: "edited" now means the person changed what, for whom, or the note.
-- Removing a planned item from the calendar unlinks its log entry without marking it edited.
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
    if new.category is distinct from old.category
       or new.child_ids is distinct from old.child_ids
       or new.note is distinct from old.note then
      new.edited_at := now();
    else
      new.edited_at := old.edited_at;
    end if;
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
