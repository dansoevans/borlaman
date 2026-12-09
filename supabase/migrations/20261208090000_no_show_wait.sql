-- Give the resident a fair chance: a collector can mark a pickup missed only 5 minutes after
-- tapping "I've arrived". Arrival time comes from the pickup's history (the latest 'arrived'
-- event), so a pickup handed back and taken again starts a fresh wait.

create or replace function public.mark_no_show(p_request_id uuid)
returns public.requests
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.requests;
  my_collector uuid := public.auth_user_collector_id();
  arrival_time timestamptz;
  minutes_left integer;
begin
  select * into target from public.requests where id = p_request_id for update;

  if target.id is null or my_collector is null or target.collector_id is distinct from my_collector then
    raise exception 'Pickup not found' using errcode = '42501';
  end if;

  if target.status <> 'arrived' then
    raise exception 'Mark a pickup as missed once you have arrived' using errcode = '23514';
  end if;

  select max(created_at) into arrival_time
  from public.request_events
  where request_id = p_request_id and event = 'arrived';

  arrival_time := coalesce(arrival_time, target.updated_at);
  minutes_left := ceil(extract(epoch from (arrival_time + interval '5 minutes' - now())) / 60);

  if minutes_left > 0 then
    raise exception 'Give the resident % more minute% before marking this pickup missed',
      minutes_left, case when minutes_left = 1 then '' else 's' end
      using errcode = '23514';
  end if;

  -- Runs as definer, so guard_request_columns doesn't fill cancelled_by: set it here.
  update public.requests
  set status = 'cancelled',
      cancel_reason = 'Nobody was at the pickup point',
      cancelled_by = auth.uid(),
      cancelled_at = now()
  where id = p_request_id
  returning * into target;

  return target;
end;
$$;

revoke execute on function public.mark_no_show(uuid) from public, anon;
grant execute on function public.mark_no_show(uuid) to authenticated;
