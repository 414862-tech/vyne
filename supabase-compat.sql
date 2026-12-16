
-- ============================================================
-- VYNE - Build 002 compatibele laag bovenop bestaand schema
-- Idempotent: voegt toe, breekt niets
-- ============================================================

-- ---------- 1. profiles.role (afgeleid van is_founder/is_cofounder) ----------
alter table public.profiles add column if not exists role text;
update public.profiles
   set role = case when is_founder then 'founder' when is_cofounder then 'cofounder' else 'member' end;
alter table public.profiles alter column role set default 'member';
alter table public.profiles alter column role set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_role_check') then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('founder','cofounder','member'));
  end if;
end $$;

-- rol altijd afgeleid van de vlaggen; client kan er niet aan zitten
create or replace function public.protect_founder_status()
returns trigger
language plpgsql
set search_path to ''
as $fn$
declare admin boolean := coalesce(current_setting('vyne.role_change', true), '') = 'on';
begin
  if tg_op = 'INSERT' then
    if not admin then
      new.is_founder := false;
      new.is_cofounder := false;
    end if;
  else
    if (new.is_founder is distinct from old.is_founder
        or new.is_cofounder is distinct from old.is_cofounder) and not admin then
      new.is_founder := old.is_founder;
      new.is_cofounder := old.is_cofounder;
    end if;
  end if;

  new.role := case when new.is_founder then 'founder'
                   when new.is_cofounder then 'cofounder'
                   else 'member' end;
  return new;
end $fn$;

-- leden mogen elkaars username zien (nodig voor chat/namen)
drop policy if exists "profiles read all" on public.profiles;
create policy "profiles read all" on public.profiles
  for select to authenticated using (true);

-- ---------- 2. user_data (notities, taken, decks, scores, muziek, ai) ----------
create table if not exists public.user_data (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  value jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_data enable row level security;

drop policy if exists "user_data own" on public.user_data;
create policy "user_data own" on public.user_data
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- 3. messages.body <-> content ----------
alter table public.messages add column if not exists body text;

create or replace function public.sync_message_body()
returns trigger
language plpgsql
set search_path to ''
as $fn$
begin
  if tg_op = 'INSERT' then
    if new.body is null or btrim(new.body) = '' then
      new.body := new.content;
    end if;
    if new.content is null or btrim(new.content) = '' then
      new.content := new.body;
    end if;
  else
    if new.body is distinct from old.body then
      new.content := new.body;
    elsif new.content is distinct from old.content then
      new.body := new.content;
    end if;
  end if;
  return new;
end $fn$;

drop trigger if exists sync_message_body_trigger on public.messages;
create trigger sync_message_body_trigger
  before insert or update on public.messages
  for each row execute function public.sync_message_body();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'messages_body_len_check') then
    alter table public.messages
      add constraint messages_body_len_check
      check (char_length(coalesce(body, content)) between 1 and 2000);
  end if;
end $$;

-- ---------- 4. conversations.kind <-> is_group ----------
alter table public.conversations add column if not exists kind text;
update public.conversations
   set kind = case when is_group then 'group' else 'dm' end
 where kind is null;
alter table public.conversations alter column kind set default 'dm';
alter table public.conversations alter column kind set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'conversations_kind_check') then
    alter table public.conversations
      add constraint conversations_kind_check check (kind in ('dm','group'));
  end if;
end $$;

create or replace function public.sync_conversation_kind()
returns trigger
language plpgsql
set search_path to ''
as $fn$
begin
  if tg_op = 'INSERT' then
    if new.is_group is null then
      new.is_group := (new.kind = 'group');
    end if;
    new.kind := case when new.is_group then 'group' else 'dm' end;
  else
    if new.kind is distinct from old.kind then
      new.is_group := (new.kind = 'group');
    elsif new.is_group is distinct from old.is_group then
      new.kind := case when new.is_group then 'group' else 'dm' end;
    end if;
  end if;
  return new;
end $fn$;

drop trigger if exists sync_conversation_kind_trigger on public.conversations;
create trigger sync_conversation_kind_trigger
  before insert or update on public.conversations
  for each row execute function public.sync_conversation_kind();

-- ---------- 5. invite codes ----------
create table if not exists public.invite_codes (
  code text primary key,
  role text not null default 'cofounder' check (role = 'cofounder'),
  created_by uuid references auth.users(id) on delete set null,
  used_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  used_at timestamptz
);

alter table public.invite_codes enable row level security;

drop policy if exists "codes founder read" on public.invite_codes;
create policy "codes founder read" on public.invite_codes
  for select to authenticated using (created_by = auth.uid() or used_by = auth.uid());

drop policy if exists "codes founder insert" on public.invite_codes;
create policy "codes founder insert" on public.invite_codes
  for insert to authenticated with check (
    created_by = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_founder)
  );

-- ---------- 6. functies ----------
create or replace function public.bootstrap_founder(p_username text)
returns text
language plpgsql security definer set search_path to ''
as $fn$
declare target uuid;
begin
  if exists (select 1 from public.profiles where is_founder) then
    return 'er is al een founder';
  end if;

  select id into target from public.profiles where lower(username) = lower(trim(p_username));
  if target is null then return 'gebruiker niet gevonden'; end if;

  perform set_config('vyne.role_change', 'on', true);
  update public.profiles set is_founder = true, is_cofounder = false where id = target;

  return 'ok';
end $fn$;

create or replace function public.make_invite()
returns text
language plpgsql security definer set search_path to ''
as $fn$
declare c text;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_founder) then
    raise exception 'alleen de founder kan uitnodigingen maken';
  end if;

  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

  insert into public.invite_codes (code, role, created_by)
  values (c, 'cofounder', auth.uid());

  return c;
end $fn$;

create or replace function public.redeem_invite(p_code text)
returns text
language plpgsql security definer set search_path to ''
as $fn$
declare inv public.invite_codes;
begin
  select * into inv from public.invite_codes
   where code = upper(trim(p_code)) and used_by is null;

  if inv.code is null then raise exception 'code ongeldig of al gebruikt'; end if;
  if auth.uid() is null then raise exception 'log eerst in'; end if;

  perform set_config('vyne.role_change', 'on', true);
  update public.profiles set is_cofounder = true, is_founder = false where id = auth.uid();

  update public.invite_codes
     set used_by = auth.uid(), used_at = now()
   where code = inv.code;

  return inv.role;
end $fn$;

create or replace function public.appoint_cofounder(p_username text)
returns text
language plpgsql security definer set search_path to ''
as $fn$
declare target uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_founder) then
    raise exception 'alleen de founder kan cofounders benoemen';
  end if;

  select id into target from public.profiles where lower(username) = lower(trim(p_username));
  if target is null then raise exception 'gebruiker niet gevonden'; end if;

  perform set_config('vyne.role_change', 'on', true);
  update public.profiles set is_cofounder = true where id = target;

  return 'ok';
end $fn$;

create or replace function public.remove_cofounder(p_username text)
returns text
language plpgsql security definer set search_path to ''
as $fn$
declare target uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_founder) then
    raise exception 'alleen de founder kan dit';
  end if;

  select id into target from public.profiles where lower(username) = lower(trim(p_username));
  if target is null then raise exception 'gebruiker niet gevonden'; end if;

  perform set_config('vyne.role_change', 'on', true);
  update public.profiles set is_cofounder = false where id = target and is_founder = false;

  return 'ok';
end $fn$;

create or replace function public.start_dm(p_username text)
returns uuid
language plpgsql security definer set search_path to ''
as $fn$
declare other uuid; conv uuid;
begin
  if auth.uid() is null then raise exception 'log eerst in'; end if;

  select id into other from public.profiles where lower(username) = lower(trim(p_username));
  if other is null then raise exception 'gebruiker niet gevonden'; end if;
  if other = auth.uid() then raise exception 'dat ben je zelf'; end if;

  select c.id into conv
    from public.conversations c
    join public.conversation_members a on a.conversation_id = c.id and a.user_id = auth.uid()
    join public.conversation_members b on b.conversation_id = c.id and b.user_id = other
   where c.kind = 'dm'
   limit 1;

  if conv is not null then return conv; end if;

  insert into public.conversations (kind, is_group, created_by)
  values ('dm', false, auth.uid())
  returning id into conv;

  insert into public.conversation_members (conversation_id, user_id)
  values (conv, auth.uid()), (conv, other);

  return conv;
end $fn$;

create or replace function public.create_group(p_name text, p_usernames text[])
returns uuid
language plpgsql security definer set search_path to ''
as $fn$
declare conv uuid; uname text; uid uuid;
begin
  if auth.uid() is null then raise exception 'log eerst in'; end if;
  if p_name is null or char_length(trim(p_name)) = 0 then
    raise exception 'groep heeft een naam nodig';
  end if;

  insert into public.conversations (kind, is_group, name, created_by)
  values ('group', true, left(trim(p_name), 60), auth.uid())
  returning id into conv;

  insert into public.conversation_members (conversation_id, user_id) values (conv, auth.uid());

  foreach uname in array coalesce(p_usernames, array[]::text[]) loop
    select id into uid from public.profiles where lower(username) = lower(trim(uname));
    if uid is not null then
      insert into public.conversation_members (conversation_id, user_id)
      values (conv, uid) on conflict do nothing;
    end if;
  end loop;

  return conv;
end $fn$;

-- ---------- 7. rechten ----------
revoke execute on function public.bootstrap_founder(text) from public, anon;
revoke execute on function public.make_invite() from public, anon;
revoke execute on function public.redeem_invite(text) from public, anon;
revoke execute on function public.appoint_cofounder(text) from public, anon;
revoke execute on function public.remove_cofounder(text) from public, anon;
revoke execute on function public.start_dm(text) from public, anon;
revoke execute on function public.create_group(text, text[]) from public, anon;

grant execute on function public.redeem_invite(text) to authenticated;
grant execute on function public.make_invite() to authenticated;
grant execute on function public.appoint_cofounder(text) to authenticated;
grant execute on function public.remove_cofounder(text) to authenticated;
grant execute on function public.start_dm(text) to authenticated;
grant execute on function public.create_group(text, text[]) to authenticated;
grant execute on function public.bootstrap_founder(text) to authenticated;
