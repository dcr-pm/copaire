-- Either parent in a family can change or delete any entry in its effort log,
-- not only the parent who logged it. Who did it and when stay as recorded and can't
-- be changed. The entry remembers who changed it last, so the log stays factual.

alter table public.completion
  add column edited_by_member_id uuid references public.member (id) on delete set null;

drop policy completion_update on public.completion;
drop policy completion_delete on public.completion;
create policy completion_update on public.completion for update to authenticated
  using (private.is_family_member(family_id)) with check (private.is_family_member(family_id));
create policy completion_delete on public.completion for delete to authenticated
  using (private.is_family_member(family_id));

-- Same as milestone 2, plus: an edit records who made it. Set only here, never by the app.
create or replace function private.stamp_completion()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.done_at := now();
    new.created_at := now();
    new.edited_at := null;
    new.edited_by_member_id := null;
  else
    new.done_at := old.done_at;
    new.created_at := old.created_at;
    if new.category is distinct from old.category
       or new.child_ids is distinct from old.child_ids
       or new.note is distinct from old.note then
      new.edited_at := now();
      new.edited_by_member_id := private.my_member_id(new.family_id);
    else
      new.edited_at := old.edited_at;
      new.edited_by_member_id := old.edited_by_member_id;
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
