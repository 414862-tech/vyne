-- ============================================================
-- VYNE Build 003 — groepen: leden met namen + leden toevoegen
-- Run dit één keer in Supabase -> SQL Editor -> Run.
-- ============================================================

create or replace function public.add_group_members(p_conv uuid, p_usernames text[])
returns integer
language plpgsql security definer
as $fn$
declare
  uname text;
  uid uuid;
  added integer := 0;
begin
  if not public.is_member(p_conv) then
    raise exception 'je zit niet in deze groep';
  end if;

  if not exists (
    select 1 from public.conversations c where c.id = p_conv and c.kind = 'group'
  ) then
    raise exception 'dit is geen groep';
  end if;

  foreach uname in array coalesce(p_usernames, array[]::text[]) loop
    select id into uid from public.profiles where lower(username) = lower(trim(uname));

    if uid is not null then
      insert into public.conversation_members (conversation_id, user_id)
      values (p_conv, uid)
      on conflict do nothing;

      if found then added := added + 1; end if;
    end if;
  end loop;

  return added;
end $fn$;

grant execute on function public.add_group_members(uuid, text[]) to authenticated;

create or replace function public.group_members(p_conv uuid)
returns table (user_id uuid, username text)
language sql security definer stable
as $fn$
  select m.user_id, p.username
    from public.conversation_members m
    join public.profiles p on p.id = m.user_id
   where m.conversation_id = p_conv
     and public.is_member(p_conv);
$fn$;

grant execute on function public.group_members(uuid) to authenticated;

drop policy if exists "group members add" on public.conversation_members;
create policy "group members add" on public.conversation_members
  for insert to authenticated
  with check (
    public.is_member(conversation_id)
    and exists (
      select 1 from public.conversations c
       where c.id = conversation_id and c.kind = 'group'
    )
  );
