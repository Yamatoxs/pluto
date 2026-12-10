-- Pluto personal diary schema for Supabase.
-- Run in the Supabase SQL Editor. All diary tables are private to the signed-in owner.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  intention text not null default '' check (char_length(intention) <= 160),
  avatar_path text,
  cover_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null,
  body text not null check (char_length(btrim(body)) between 1 and 120),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  mood text check (mood is null or mood in ('Presente', 'Animado', 'Tranquilo', 'Cansado', 'Desafiado')),
  happened_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.daily_reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null,
  body text not null default '' check (char_length(body) <= 800),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date)
);

create table if not exists public.daily_media (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null,
  media_type text not null check (media_type in ('image', 'video')),
  activity_label text not null default '' check (char_length(activity_label) <= 120),
  caption text not null default '' check (char_length(caption) <= 180),
  object_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 104857600),
  created_at timestamptz not null default now()
);

-- The PWA keeps its full day-by-day state in one private JSON snapshot per account.
create table if not exists public.diary_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists daily_plans_user_date_idx on public.daily_plans (user_id, entry_date, created_at);
create index if not exists daily_moments_user_date_idx on public.daily_moments (user_id, entry_date, happened_at);
create index if not exists daily_media_user_date_idx on public.daily_media (user_id, entry_date, created_at);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists daily_plans_set_updated_at on public.daily_plans;
create trigger daily_plans_set_updated_at
before update on public.daily_plans
for each row execute function public.set_updated_at();

drop trigger if exists daily_reflections_set_updated_at on public.daily_reflections;
create trigger daily_reflections_set_updated_at
before update on public.daily_reflections
for each row execute function public.set_updated_at();

drop trigger if exists diary_snapshots_set_updated_at on public.diary_snapshots;
create trigger diary_snapshots_set_updated_at
before update on public.diary_snapshots
for each row execute function public.set_updated_at();

-- Create a profile automatically when Supabase Auth creates an account.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 40))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.daily_plans enable row level security;
alter table public.daily_moments enable row level security;
alter table public.daily_reflections enable row level security;
alter table public.daily_media enable row level security;
alter table public.diary_snapshots enable row level security;

revoke all on table public.profiles, public.daily_plans, public.daily_moments, public.daily_reflections, public.daily_media from public, anon, authenticated;
revoke all on table public.diary_snapshots from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.daily_plans, public.daily_moments, public.daily_reflections, public.daily_media to authenticated;
grant select, insert, update on table public.diary_snapshots to authenticated;

drop policy if exists diary_snapshots_read_own on public.diary_snapshots;
create policy diary_snapshots_read_own on public.diary_snapshots
for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists diary_snapshots_insert_own on public.diary_snapshots;
create policy diary_snapshots_insert_own on public.diary_snapshots
for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists diary_snapshots_update_own on public.diary_snapshots;
create policy diary_snapshots_update_own on public.diary_snapshots
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles
for select to authenticated
using ((select auth.uid()) = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

drop policy if exists daily_plans_read_own on public.daily_plans;
create policy daily_plans_read_own on public.daily_plans
for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists daily_plans_insert_own on public.daily_plans;
create policy daily_plans_insert_own on public.daily_plans
for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists daily_plans_update_own on public.daily_plans;
create policy daily_plans_update_own on public.daily_plans
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists daily_plans_delete_own on public.daily_plans;
create policy daily_plans_delete_own on public.daily_plans
for delete to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists daily_moments_read_own on public.daily_moments;
create policy daily_moments_read_own on public.daily_moments
for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists daily_moments_insert_own on public.daily_moments;
create policy daily_moments_insert_own on public.daily_moments
for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists daily_moments_update_own on public.daily_moments;
create policy daily_moments_update_own on public.daily_moments
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists daily_moments_delete_own on public.daily_moments;
create policy daily_moments_delete_own on public.daily_moments
for delete to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists daily_reflections_read_own on public.daily_reflections;
create policy daily_reflections_read_own on public.daily_reflections
for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists daily_reflections_insert_own on public.daily_reflections;
create policy daily_reflections_insert_own on public.daily_reflections
for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists daily_reflections_update_own on public.daily_reflections;
create policy daily_reflections_update_own on public.daily_reflections
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists daily_reflections_delete_own on public.daily_reflections;
create policy daily_reflections_delete_own on public.daily_reflections
for delete to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists daily_media_read_own on public.daily_media;
create policy daily_media_read_own on public.daily_media
for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists daily_media_insert_own on public.daily_media;
create policy daily_media_insert_own on public.daily_media
for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists daily_media_update_own on public.daily_media;
create policy daily_media_update_own on public.daily_media
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists daily_media_delete_own on public.daily_media;
create policy daily_media_delete_own on public.daily_media
for delete to authenticated
using ((select auth.uid()) = user_id);

-- Private bucket for profile photos and diary media, capped at 100 MB per file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pluto-private',
  'pluto-private',
  false,
  104857600,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists pluto_media_read_own on storage.objects;
create policy pluto_media_read_own on storage.objects
for select to authenticated
using (bucket_id = 'pluto-private' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists pluto_media_insert_own on storage.objects;
create policy pluto_media_insert_own on storage.objects
for insert to authenticated
with check (bucket_id = 'pluto-private' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists pluto_media_update_own on storage.objects;
create policy pluto_media_update_own on storage.objects
for update to authenticated
using (bucket_id = 'pluto-private' and (storage.foldername(name))[1] = (select auth.uid()::text))
with check (bucket_id = 'pluto-private' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists pluto_media_delete_own on storage.objects;
create policy pluto_media_delete_own on storage.objects
for delete to authenticated
using (bucket_id = 'pluto-private' and (storage.foldername(name))[1] = (select auth.uid()::text));
