-- Keep the collector location log from growing forever: a nightly job
-- deletes rows older than 30 days. The live position clients watch lives on
-- collectors.current_location and isn't affected.
create extension if not exists pg_cron with schema pg_catalog;

-- Lets the nightly delete find old rows without scanning the whole table.
create index if not exists idx_collector_locations_recorded_at
  on public.collector_locations using brin (recorded_at);

create or replace function public.purge_old_collector_locations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  delete from public.collector_locations
  where recorded_at < now() - interval '30 days';
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.purge_old_collector_locations() from public, anon, authenticated;

-- 02:30 UTC every night (02:30 in Ghana).
select cron.schedule(
  'purge-old-collector-locations',
  '30 2 * * *',
  $$select public.purge_old_collector_locations();$$
);
