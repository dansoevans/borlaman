create extension if not exists "pgcrypto";
create extension if not exists "postgis";

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  logo_url text,
  contact_email text,
  contact_phone text,
  address jsonb,
  commission_rate numeric(5,2) default 10.00,
  currency text default 'GHS',
  service_areas text[] default '{}',
  pricing_config jsonb default '{}'::jsonb,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

insert into public.businesses (name, slug, contact_email, currency, service_areas, pricing_config)
values (
  'Borlaman',
  'borlaman',
  'hello@borlaman.com',
  'GHS',
  array['Accra'],
  '{"small": 15, "medium": 30, "large": 50, "default_per_kg_rate": 8}'::jsonb
)
on conflict (slug) do update
set name = excluded.name,
    updated_at = now();

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('client', 'collector', 'business_admin', 'super_admin')),
  business_id uuid references public.businesses(id),
  full_name text not null,
  phone text,
  phone_verified boolean default false,
  avatar_url text,
  address jsonb,
  push_token text,
  notification_prefs jsonb default '{"status_updates": true, "promotions": true, "quiet_hours": null}'::jsonb,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.collectors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  business_id uuid not null references public.businesses(id),
  license_number text,
  vehicle_info jsonb,
  service_areas text[] default '{}',
  availability jsonb default '[]'::jsonb,
  status text default 'offline' check (status in ('online', 'offline', 'on_job')),
  current_location jsonb,
  per_kg_rate numeric(10,2),
  currency text default 'GHS',
  total_completed integer default 0,
  total_earnings numeric(12,2) default 0,
  avg_rating numeric(3,2) default 0,
  acceptance_rate numeric(5,2) default 0,
  is_verified boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_profiles_business on public.profiles (business_id);
create index if not exists idx_collectors_business_status on public.collectors (business_id, status);

grant usage on schema public to authenticated;
grant select on public.businesses to authenticated;
grant select, update on public.profiles to authenticated;
grant select, update on public.collectors to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_businesses_updated_at on public.businesses;
create trigger set_businesses_updated_at
before update on public.businesses
for each row execute function public.set_updated_at();

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_collectors_updated_at on public.collectors;
create trigger set_collectors_updated_at
before update on public.collectors
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  requested_business_id uuid;
  default_business_id uuid;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'client');

  if requested_role not in ('client', 'collector') then
    requested_role := 'client';
  end if;

  select id into default_business_id
  from public.businesses
  where slug = 'borlaman'
  limit 1;

  requested_business_id := coalesce(
    nullif(new.raw_user_meta_data ->> 'business_id', '')::uuid,
    default_business_id
  );

  insert into public.profiles (id, role, business_id, full_name, phone, avatar_url)
  values (
    new.id,
    requested_role,
    requested_business_id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1), 'Borlaman User'),
    new.phone,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  if requested_role = 'collector' then
    insert into public.collectors (user_id, business_id, per_kg_rate, currency)
    values (new.id, requested_business_id, 8.00, 'GHS')
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.businesses enable row level security;
alter table public.profiles enable row level security;
alter table public.collectors enable row level security;

drop policy if exists "Authenticated users can read active businesses" on public.businesses;
create policy "Authenticated users can read active businesses"
on public.businesses for select
to authenticated
using (is_active = true);

drop policy if exists "Business admins can update their business" on public.businesses;
create policy "Business admins can update their business"
on public.businesses for update
to authenticated
using (
  exists (
    select 1 from public.profiles
    where id = auth.uid()
      and profiles.business_id = businesses.id
      and profiles.role in ('business_admin', 'super_admin')
  )
)
with check (
  exists (
    select 1 from public.profiles
    where id = auth.uid()
      and profiles.business_id = businesses.id
      and profiles.role in ('business_admin', 'super_admin')
  )
);

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
on public.profiles for select
to authenticated
using (
  id = auth.uid()
  or exists (
    select 1 from public.profiles viewer
    where viewer.id = auth.uid()
      and viewer.role = 'super_admin'
  )
);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "Business members can read collectors" on public.collectors;
create policy "Business members can read collectors"
on public.collectors for select
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.profiles viewer
    where viewer.id = auth.uid()
      and viewer.business_id = collectors.business_id
      and viewer.role in ('business_admin', 'super_admin')
  )
);

drop policy if exists "Collectors can update own collector row" on public.collectors;
create policy "Collectors can update own collector row"
on public.collectors for update
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.profiles viewer
    where viewer.id = auth.uid()
      and viewer.business_id = collectors.business_id
      and viewer.role in ('business_admin', 'super_admin')
  )
)
with check (
  user_id = auth.uid()
  or exists (
    select 1 from public.profiles viewer
    where viewer.id = auth.uid()
      and viewer.business_id = collectors.business_id
      and viewer.role in ('business_admin', 'super_admin')
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
