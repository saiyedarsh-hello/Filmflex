-- CinePulse Social & User Database Schema for Supabase (Postgres + RLS)
-- Safe to run multiple times (idempotent).

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  bio text not null default '',
  avatar_url text,
  favorite_genres text[] not null default '{}',
  favorite_media_ids text[] not null default '{}',
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (
    username is null or username ~ '^[a-z0-9_]{3,20}$'
  )
);

-- 2. USER MEDIA ENTRIES
create table if not exists public.user_media_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_id text not null,
  media_type text not null check (media_type in ('movie', 'tv')),
  status text not null check (status in ('watched', 'watching', 'watchlist')),
  rating numeric(3,1) check (rating is null or (rating >= 1.0 and rating <= 10.0)),
  is_favorite boolean not null default false,
  rewatch_count integer not null default 0,
  media_snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, media_id)
);

-- 3. CUSTOM LISTS & ITEMS
create table if not exists public.custom_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text not null default '',
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.custom_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.custom_lists(id) on delete cascade,
  media_id text not null,
  media_snapshot jsonb not null default '{}'::jsonb,
  position integer not null default 0,
  added_at timestamptz not null default now(),
  unique (list_id, media_id)
);

-- 4. FOLLOWS (supports public instant follow & private follow requests)
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'accepted',
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

alter table public.follows
  add column if not exists status text not null default 'accepted';

alter table public.follows drop constraint if exists follows_status_check;
alter table public.follows
  add constraint follows_status_check check (status in ('pending', 'accepted'));

create index if not exists idx_user_media_entries_user_updated
  on public.user_media_entries (user_id, updated_at desc);
create index if not exists idx_custom_lists_user
  on public.custom_lists (user_id, created_at desc);
create index if not exists idx_follows_following
  on public.follows (following_id, status);

-- USERNAME AVAILABILITY CHECK (works across both public and private profiles)
create or replace function public.is_username_available(target_username text, exclude_user_id uuid default null)
returns boolean
language sql
security definer set search_path = public
as $$
  select not exists (
    select 1 from public.profiles
    where lower(username) = lower(target_username)
      and (exclude_user_id is null or id <> exclude_user_id)
  );
$$;

grant execute on function public.is_username_available(text, uuid) to anon, authenticated;

-- EMAIL AVAILABILITY CHECK (prevents two accounts from registering the same email)
create or replace function public.is_email_available(target_email text)
returns boolean
language sql
security definer set search_path = public, auth
as $$
  select not exists (
    select 1 from auth.users
    where lower(email) = lower(trim(target_email))
  );
$$;

grant execute on function public.is_email_available(text) to anon, authenticated;

-- AUTO-CREATE PROFILE ON SIGNUP
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ENFORCE PENDING VS ACCEPTED FOLLOW STATUS BASED ON TARGET PRIVACY
create or replace function public.handle_follow_request()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  target_is_public boolean;
begin
  select is_public into target_is_public
  from public.profiles
  where id = new.following_id;

  if coalesce(target_is_public, true) then
    new.status := 'accepted';
  else
    new.status := 'pending';
  end if;
  return new;
end;
$$;

drop trigger if exists before_follow_insert on public.follows;
create trigger before_follow_insert
  before insert on public.follows
  for each row execute procedure public.handle_follow_request();

alter table public.profiles enable row level security;
alter table public.user_media_entries enable row level security;
alter table public.custom_lists enable row level security;
alter table public.custom_list_items enable row level security;
alter table public.follows enable row level security;

-- PROFILES POLICIES (private profiles are discoverable in search so users can send follow requests)
drop policy if exists "Profiles readable if public or self" on public.profiles;
create policy "Profiles readable if public or self"
  on public.profiles for select
  using (auth.uid() = id or is_public = true or auth.role() = 'authenticated');

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- USER MEDIA ENTRIES POLICIES (locked for private accounts unless follow request accepted)
drop policy if exists "Entries readable if self or public profile" on public.user_media_entries;
create policy "Entries readable if self or public profile"
  on public.user_media_entries for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.profiles p
      where p.id = user_id and p.is_public = true
    )
    or exists (
      select 1 from public.follows f
      where f.follower_id = auth.uid()
        and f.following_id = user_id
        and f.status = 'accepted'
    )
  );

drop policy if exists "Users manage own entries" on public.user_media_entries;
create policy "Users manage own entries"
  on public.user_media_entries for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- CUSTOM LISTS POLICIES
drop policy if exists "Lists readable if self or public" on public.custom_lists;
create policy "Lists readable if self or public"
  on public.custom_lists for select
  using (
    auth.uid() = user_id
    or (
      is_public = true
      and (
        exists (
          select 1 from public.profiles p
          where p.id = user_id and p.is_public = true
        )
        or exists (
          select 1 from public.follows f
          where f.follower_id = auth.uid()
            and f.following_id = user_id
            and f.status = 'accepted'
        )
      )
    )
  );

drop policy if exists "Users manage own lists" on public.custom_lists;
create policy "Users manage own lists"
  on public.custom_lists for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- CUSTOM LIST ITEMS POLICIES
drop policy if exists "List items follow parent list visibility" on public.custom_list_items;
create policy "List items follow parent list visibility"
  on public.custom_list_items for select
  using (
    exists (
      select 1 from public.custom_lists l
      left join public.profiles p on p.id = l.user_id
      where l.id = list_id
        and (
          l.user_id = auth.uid()
          or (
            l.is_public = true
            and (
              p.is_public = true
              or exists (
                select 1 from public.follows f
                where f.follower_id = auth.uid()
                  and f.following_id = l.user_id
                  and f.status = 'accepted'
              )
            )
          )
        )
    )
  );

drop policy if exists "Users manage own list items" on public.custom_list_items;
create policy "Users manage own list items"
  on public.custom_list_items for all
  using (
    exists (
      select 1 from public.custom_lists l
      where l.id = list_id and l.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.custom_lists l
      where l.id = list_id and l.user_id = auth.uid()
    )
  );

-- FOLLOWS POLICIES
drop policy if exists "Follows readable by authenticated users" on public.follows;
create policy "Follows readable by authenticated users"
  on public.follows for select
  using (
    auth.uid() = follower_id
    or auth.uid() = following_id
    or status = 'accepted'
  );

drop policy if exists "Users can follow/unfollow as themselves" on public.follows;
create policy "Users can follow/unfollow as themselves"
  on public.follows for insert
  with check (auth.uid() = follower_id);

drop policy if exists "Receivers can accept follow requests" on public.follows;
create policy "Receivers can accept follow requests"
  on public.follows for update
  using (auth.uid() = following_id)
  with check (auth.uid() = following_id);

drop policy if exists "Users can unfollow as themselves" on public.follows;
create policy "Users can unfollow as themselves"
  on public.follows for delete
  using (auth.uid() = follower_id or auth.uid() = following_id);

-- 5. FRIEND RECOMMENDATIONS (personal recommendation messages & chat)
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  media_id text not null,
  media_type text not null check (media_type in ('movie', 'tv')),
  media_snapshot jsonb not null default '{}'::jsonb,
  message text not null,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create index if not exists idx_recommendations_pair_created
  on public.recommendations (sender_id, recipient_id, created_at desc);
create index if not exists idx_recommendations_recipient_created
  on public.recommendations (recipient_id, sender_id, created_at desc);

alter table public.recommendations enable row level security;

drop policy if exists "Recommendations readable by sender or recipient" on public.recommendations;
create policy "Recommendations readable by sender or recipient"
  on public.recommendations for select
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "Users can send recommendations as themselves" on public.recommendations;
create policy "Users can send recommendations as themselves"
  on public.recommendations for insert
  with check (auth.uid() = sender_id);

drop policy if exists "Sender or recipient can delete recommendations" on public.recommendations;
create policy "Sender or recipient can delete recommendations"
  on public.recommendations for delete
  using (auth.uid() = sender_id or auth.uid() = recipient_id);
