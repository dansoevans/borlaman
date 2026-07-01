create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  client_id uuid not null references public.profiles(id),
  collector_id uuid references public.collectors(id),
  waste_types text[] not null,
  bin_size text check (bin_size in ('small', 'medium', 'large')),
  estimated_price numeric(10,2),
  final_price numeric(10,2),
  currency text default 'GHS',
  pickup_address text not null,
  pickup_location geography(point, 4326),
  pickup_lat numeric(10,7),
  pickup_lng numeric(10,7),
  scheduled_date date not null,
  scheduled_time text not null,
  status text not null default 'pending'
    check (status in (
      'pending',
      'assigned',
      'accepted',
      'on_the_way',
      'arrived',
      'picked_up',
      'awaiting_payment',
      'completed',
      'cancelled'
    )),
  weight_kg numeric(10,2),
  per_kg_rate numeric(10,2),
  pickup_photos text[] default '{}',
  client_notes text,
  collector_notes jsonb default '[]'::jsonb,
  cancelled_by uuid references public.profiles(id),
  cancel_reason text,
  cancelled_at timestamptz,
  assigned_at timestamptz,
  picked_up_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_requests_location on public.requests using gist (pickup_location);
create index if not exists idx_requests_status on public.requests (status);
create index if not exists idx_requests_client on public.requests (client_id, status, created_at desc);
create index if not exists idx_requests_collector on public.requests (collector_id, status, created_at desc);
create index if not exists idx_requests_schedule on public.requests (scheduled_date, scheduled_time);
create unique index if not exists idx_requests_business_slot_active
  on public.requests (business_id, scheduled_date, scheduled_time)
  where status <> 'cancelled';

grant select, insert, update on public.requests to authenticated;

drop trigger if exists set_requests_updated_at on public.requests;
create trigger set_requests_updated_at
before update on public.requests
for each row execute function public.set_updated_at();

create or replace function public.set_request_pickup_location()
returns trigger
language plpgsql
as $$
begin
  if new.pickup_lat is not null and new.pickup_lng is not null then
    new.pickup_location = st_setsrid(st_makepoint(new.pickup_lng::double precision, new.pickup_lat::double precision), 4326)::geography;
  end if;

  return new;
end;
$$;

drop trigger if exists set_request_pickup_location on public.requests;
create trigger set_request_pickup_location
before insert or update of pickup_lat, pickup_lng on public.requests
for each row execute function public.set_request_pickup_location();

create or replace function public.validate_request_status_transition()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and old.status is distinct from new.status then
    if not (
      (old.status = 'pending' and new.status in ('assigned', 'cancelled')) or
      (old.status = 'assigned' and new.status in ('accepted', 'cancelled')) or
      (old.status = 'accepted' and new.status in ('on_the_way', 'cancelled')) or
      (old.status = 'on_the_way' and new.status in ('arrived', 'cancelled')) or
      (old.status = 'arrived' and new.status in ('picked_up', 'cancelled')) or
      (old.status = 'picked_up' and new.status = 'awaiting_payment') or
      (old.status = 'awaiting_payment' and new.status = 'completed')
    ) then
      raise exception 'Invalid request status transition: % -> %', old.status, new.status
        using errcode = '23514';
    end if;

    if new.status = 'assigned' and new.collector_id is null then
      raise exception 'collector_id is required when assigning a request'
        using errcode = '23514';
    end if;

    if new.status = 'assigned' then
      new.assigned_at = coalesce(new.assigned_at, now());
    elsif new.status = 'picked_up' then
      new.picked_up_at = coalesce(new.picked_up_at, now());
    elsif new.status = 'completed' then
      new.completed_at = coalesce(new.completed_at, now());
    elsif new.status = 'cancelled' then
      new.cancelled_at = coalesce(new.cancelled_at, now());
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists validate_request_status_transition on public.requests;
create trigger validate_request_status_transition
before update on public.requests
for each row execute function public.validate_request_status_transition();

alter table public.requests enable row level security;

drop policy if exists "Clients collectors and admins can read relevant requests" on public.requests;
create policy "Clients collectors and admins can read relevant requests"
on public.requests for select
to authenticated
using (
  client_id = (select auth.uid())
  or exists (
    select 1 from public.collectors c
    where c.user_id = (select auth.uid())
      and c.business_id = requests.business_id
      and (
        requests.status = 'pending'
        or requests.collector_id = c.id
      )
  )
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.business_id = requests.business_id
      and p.role in ('business_admin', 'super_admin')
  )
);

drop policy if exists "Clients can create own requests" on public.requests;
create policy "Clients can create own requests"
on public.requests for insert
to authenticated
with check (
  client_id = (select auth.uid())
  and status = 'pending'
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'client'
      and p.business_id = requests.business_id
  )
);

drop policy if exists "Clients can cancel own active requests" on public.requests;
create policy "Clients can cancel own active requests"
on public.requests for update
to authenticated
using (
  client_id = (select auth.uid())
  and status in ('pending', 'assigned', 'accepted')
)
with check (
  client_id = (select auth.uid())
  and status = 'cancelled'
  and cancelled_by = (select auth.uid())
);

drop policy if exists "Collectors can claim and progress own requests" on public.requests;
create policy "Collectors can claim and progress own requests"
on public.requests for update
to authenticated
using (
  exists (
    select 1 from public.collectors c
    where c.user_id = (select auth.uid())
      and c.business_id = requests.business_id
      and (
        (requests.status = 'pending' and requests.collector_id is null)
        or requests.collector_id = c.id
      )
  )
)
with check (
  exists (
    select 1 from public.collectors c
    where c.user_id = (select auth.uid())
      and c.business_id = requests.business_id
      and requests.collector_id = c.id
      and requests.status in ('assigned', 'accepted', 'on_the_way', 'arrived', 'picked_up', 'awaiting_payment', 'cancelled')
  )
);

drop policy if exists "Business admins can manage business requests" on public.requests;
create policy "Business admins can manage business requests"
on public.requests for update
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.business_id = requests.business_id
      and p.role in ('business_admin', 'super_admin')
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.business_id = requests.business_id
      and p.role in ('business_admin', 'super_admin')
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-photos', 'request-photos', false, 10485760, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.requests;
  end if;
exception
  when duplicate_object then null;
end;
$$;
