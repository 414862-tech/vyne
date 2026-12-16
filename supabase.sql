-- ============================================================
-- VYNE — database schema, rollen, founder-systeem, chat
-- Plak dit in Supabase > SQL Editor en run het in 1 keer.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. PROFILES
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (char_length(username) between 3 and 24),
  avatar_url text,
  role text not null default 'member' check (role in ('founder','cofounder','member')),
  created_at timestamptz not null default now()
);

create unique index if not exists profiles_username_key on public.profiles (lower(username));

alter table public.profiles enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- rol mag alleen via de functies hieronder veranderen
create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer as $$
begin
  if new.role is distinct from old.role
     and coalesce(current_setting('vyne.role_change', true), '') <> 'on' then
    new.role := old.role;
  end if;
  return new;
end $$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- automatisch profiel bij signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := regexp_replace(
    coalesce(new.raw_user_meta_data->>'username', split_part(coalesce(new.email,'member'),'@',1)),
    '[^a-zA-Z0-9_]', '', 'g');

  if char_length(base) < 3 then base := 'member'; end if;
  base := left(base, 20);
  candidate := base;

  loop
    begin
      insert into public.profiles (id, username, avatar_url)
      values (new.id, candidate, new.raw_user_meta_data->>'avatar_url');
      exit;
    exception when unique_violation then
      n := n + 1;
      candidate := left(base, 20) || n::text;
      if n > 50 then exit; end if;
    end;
  end loop;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- 2. USER DATA (notities, taken, decks, scores, muziek, ai chat)
-- ------------------------------------------------------------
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

-- ------------------------------------------------------------
-- 3. FOUNDER + COFOUNDERS
-- ------------------------------------------------------------
create table if not exists public.invite_codes (
  code text primary key,
  role text not null default 'cofounder' check (role in ('cofounder')),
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
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'founder')
  );

-- eerste founder zetten, alleen als er nog geen founder is
create or replace function public.bootstrap_founder(p_username text)
returns text language plpgsql security definer as $$
declare target uuid;
begin
  if exists (select 1 from public.profiles where role = 'founder') then
    return 'er is al een founder';
  end if;

  select id into target from public.profiles where lower(username) = lower(p_username);
  if target is null then return 'gebruiker niet gevonden'; end if;

  perform set_config('vyne.role_change','on',true);
  update public.profiles set role = 'founder' where id = target;

  return 'ok';
end $$;

create or replace function public.make_invite()
returns text language plpgsql security definer as $$
declare code text;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'founder') then
    raise exception 'alleen de founder kan uitnodigingen maken';
  end if;

  code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));

  insert into public.invite_codes (code, role, created_by)
  values (code, 'cofounder', auth.uid());

  return code;
end $$;

create or replace function public.redeem_invite(p_code text)
returns text language plpgsql security definer as $$
declare inv public.invite_codes;
begin
  select * into inv from public.invite_codes
   where code = upper(trim(p_code)) and used_by is null;

  if inv.code is null then raise exception 'code ongeldig of al gebruikt'; end if;

  perform set_config('vyne.role_change','on',true);
  update public.profiles set role = inv.role where id = auth.uid();

  update public.invite_codes
     set used_by = auth.uid(), used_at = now()
   where code = inv.code;

  return inv.role;
end $$;

create or replace function public.appoint_cofounder(p_username text)
returns text language plpgsql security definer as $$
declare target uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'founder') then
    raise exception 'alleen de founder kan cofounders benoemen';
  end if;

  select id into target from public.profiles where lower(username) = lower(trim(p_username));
  if target is null then raise exception 'gebruiker niet gevonden'; end if;

  perform set_config('vyne.role_change','on',true);
  update public.profiles set role = 'cofounder' where id = target;

  return 'ok';
end $$;

create or replace function public.remove_cofounder(p_username text)
returns text language plpgsql security definer as $$
declare target uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'founder') then
    raise exception 'alleen de founder kan dit';
  end if;

  select id into target from public.profiles where lower(username) = lower(trim(p_username));
  if target is null then raise exception 'gebruiker niet gevonden'; end if;

  perform set_config('vyne.role_change','on',true);
  update public.profiles set role = 'member' where id = target and role = 'cofounder';

  return 'ok';
end $$;

-- ------------------------------------------------------------
-- 4. CHAT: 1-op-1 en groepen
-- ------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'dm' check (kind in ('dm','group')),
  name text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists messages_conv_idx on public.messages (conversation_id, created_at);

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

create or replace function public.is_member(p_conv uuid)
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.conversation_members m
     where m.conversation_id = p_conv and m.user_id = auth.uid()
  );
$$;

drop policy if exists "conv read" on public.conversations;
create policy "conv read" on public.conversations
  for select to authenticated using (public.is_member(id));

drop policy if exists "members read" on public.conversation_members;
create policy "members read" on public.conversation_members
  for select to authenticated using (public.is_member(conversation_id));

drop policy if exists "messages read" on public.messages;
create policy "messages read" on public.messages
  for select to authenticated using (public.is_member(conversation_id));

drop policy if exists "messages insert" on public.messages;
create policy "messages insert" on public.messages
  for insert to authenticated with check (sender_id = auth.uid() and public.is_member(conversation_id));

-- start of pak een bestaande DM met een username
create or replace function public.start_dm(p_username text)
returns uuid language plpgsql security definer as $$
declare other uuid; conv uuid;
begin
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

  insert into public.conversations (kind, created_by) values ('dm', auth.uid()) returning id into conv;
  insert into public.conversation_members (conversation_id, user_id) values (conv, auth.uid()), (conv, other);

  return conv;
end $$;

create or replace function public.create_group(p_name text, p_usernames text[])
returns uuid language plpgsql security definer as $$
declare conv uuid; uname text; uid uuid;
begin
  if p_name is null or char_length(trim(p_name)) = 0 then raise exception 'groep heeft een naam nodig'; end if;

  insert into public.conversations (kind, name, created_by)
  values ('group', left(trim(p_name), 60), auth.uid()) returning id into conv;

  insert into public.conversation_members (conversation_id, user_id) values (conv, auth.uid());

  foreach uname in array p_usernames loop
    select id into uid from public.profiles where lower(username) = lower(trim(uname));
    if uid is not null then
      insert into public.conversation_members (conversation_id, user_id)
      values (conv, uid) on conflict do nothing;
    end if;
  end loop;

  return conv;
end $$;

-- ------------------------------------------------------------
-- 5. ZET JEZELF ALS FOUNDER (eenmalig, pas aan naar jouw username)
-- ------------------------------------------------------------
-- select public.bootstrap_founder('jouwusername');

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
