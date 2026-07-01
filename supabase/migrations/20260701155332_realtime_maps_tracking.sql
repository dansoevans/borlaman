create table if not exists public.collector_locations (
  id uuid primary key default gen_random_uuid(),
  collector_id uuid not null references public.collectors(id),
  request_id uuid references public.requests(id),
  location geography(point, 4326) not null,
  lat numeric(10,7) not null,
  lng numeric(10,7) not null,
  heading numeric(5,1),
  speed numeric(5,1),
  recorded_at timestamptz default now()
);

drop policy if exists "Clients can read active assigned collectors" on public.collectors;
create policy "Clients can read active assigned collectors"
on public.collectors for select
to authenticated
using (
  exists (
    select 1 from public.requests r
    where r.collector_id = collectors.id
      and r.client_id = (select auth.uid())
      and r.status in ('assigned', 'accepted', 'on_the_way', 'arrived', 'picked_up', 'awaiting_payment')
  )
);

create index if not exists idx_collector_locations on public.collector_locations (collector_id, recorded_at desc);
create index if not exists idx_collector_locations_request on public.collector_locations (request_id, recorded_at desc);
create index if not exists idx_collector_locations_geo on public.collector_locations using gist (location);

grant select, insert on public.collector_locations to authenticated;

create or replace function public.set_collector_location_point()
returns trigger
language plpgsql
as $$
begin
  new.location = st_setsrid(st_makepoint(new.lng::double precision, new.lat::double precision), 4326)::geography;
  return new;
end;
$$;

drop trigger if exists set_collector_location_point on public.collector_locations;
create trigger set_collector_location_point
before insert or update of lat, lng on public.collector_locations
for each row execute function public.set_collector_location_point();

alter table public.collector_locations enable row level security;

drop policy if exists "Collectors can insert own location logs" on public.collector_locations;
create policy "Collectors can insert own location logs"
on public.collector_locations for insert
to authenticated
with check (
  exists (
    select 1 from public.collectors c
    where c.id = collector_locations.collector_id
      and c.user_id = (select auth.uid())
  )
);

drop policy if exists "Participants can read relevant location logs" on public.collector_locations;
create policy "Participants can read relevant location logs"
on public.collector_locations for select
to authenticated
using (
  exists (
    select 1 from public.collectors c
    where c.id = collector_locations.collector_id
      and c.user_id = (select auth.uid())
  )
  or exists (
    select 1 from public.requests r
    where r.id = collector_locations.request_id
      and r.client_id = (select auth.uid())
      and r.collector_id = collector_locations.collector_id
      and r.status in ('accepted', 'on_the_way', 'arrived', 'picked_up', 'awaiting_payment')
  )
  or exists (
    select 1
    from public.collectors c
    join public.profiles p on p.business_id = c.business_id
    where c.id = collector_locations.collector_id
      and p.id = (select auth.uid())
      and p.role in ('business_admin', 'super_admin')
  )
);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.collector_locations;
    alter publication supabase_realtime add table public.collectors;
  end if;
exception
  when duplicate_object then null;
end;
$$;
