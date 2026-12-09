-- The collector arrived and nobody was there: the pickup is closed as missed instead of being
-- handed to another collector. Collectors can no longer cancel directly; they either hand a
-- pickup back (release_request) or mark it missed here.

create or replace function public.mark_no_show(p_request_id uuid)
returns public.requests
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.requests;
  my_collector uuid := public.auth_user_collector_id();
begin
  select * into target from public.requests where id = p_request_id for update;

  if target.id is null or my_collector is null or target.collector_id is distinct from my_collector then
    raise exception 'Pickup not found' using errcode = '42501';
  end if;

  if target.status <> 'arrived' then
    raise exception 'Mark a pickup as missed once you have arrived' using errcode = '23514';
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

-- Collectors keep claiming and progressing their pickups, but not cancelling them.
alter policy "Collectors can claim and progress own requests" on public.requests
with check (
  collector_id = public.auth_user_collector_id()
  and status = any (array['assigned', 'accepted', 'on_the_way', 'arrived', 'picked_up', 'awaiting_payment'])
);

-- Alerts: a missed pickup gets its own wording for the resident.
create or replace function public.notify_request_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  collector_user_id uuid;
  old_collector_user_id uuid;
  slot_text text;
  payload jsonb;
  kind text := 'status_update';
  title text;
  body text;
begin
  slot_text := to_char(new.scheduled_date, 'Dy DD Mon') || ' at ' || new.scheduled_time;
  payload := jsonb_build_object('request_id', new.id, 'status', new.status);

  if new.collector_id is not null then
    select user_id into collector_user_id
    from public.collectors
    where id = new.collector_id;
  end if;

  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, type, title, body, data)
    select c.user_id, 'new_request', 'New pickup request', slot_text || ' · ' || new.pickup_address, payload
    from public.collectors c
    join public.profiles p on p.id = c.user_id
    where c.business_id = new.business_id
      and c.is_verified
      and p.is_active;

    return new;
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'pending' then
    if old.collector_id is not null then
      select user_id into old_collector_user_id
      from public.collectors
      where id = old.collector_id;
    end if;

    insert into public.notifications (user_id, type, title, body, data)
    values (
      new.client_id,
      'status_update',
      'Finding you a new collector',
      'Your collector can''t make it. Your pickup for ' || slot_text || ' is open again for another collector.',
      payload
    );

    insert into public.notifications (user_id, type, title, body, data)
    select c.user_id, 'new_request', 'Pickup open again', slot_text || ' · ' || new.pickup_address, payload
    from public.collectors c
    join public.profiles p on p.id = c.user_id
    where c.business_id = new.business_id
      and c.is_verified
      and p.is_active
      and c.id is distinct from old.collector_id;

    if old_collector_user_id is not null and old_collector_user_id is distinct from auth.uid() then
      insert into public.notifications (user_id, type, title, body, data)
      values (
        old_collector_user_id,
        'status_update',
        'Pickup removed from your jobs',
        'The pickup at ' || new.pickup_address || ' for ' || slot_text || ' was put back on the feed.',
        payload
      );
    end if;

    return new;
  end if;

  if new.status = 'cancelled' then
    if new.cancelled_by is distinct from new.client_id then
      if old.status = 'arrived' and new.cancel_reason = 'Nobody was at the pickup point' then
        insert into public.notifications (user_id, type, title, body, data)
        values (
          new.client_id,
          'status_update',
          'Missed pickup',
          'Your collector came for your ' || slot_text || ' pickup but couldn''t find you or the waste. Book again when you''re ready.',
          payload
        );
      else
        insert into public.notifications (user_id, type, title, body, data)
        values (
          new.client_id,
          'status_update',
          'Pickup cancelled',
          'Your pickup for ' || slot_text || ' was cancelled'
            || coalesce(': ' || nullif(new.cancel_reason, ''), '') || '.',
          payload
        );
      end if;
    end if;

    if collector_user_id is not null and new.cancelled_by is distinct from collector_user_id then
      insert into public.notifications (user_id, type, title, body, data)
      values (
        collector_user_id,
        'status_update',
        'Pickup cancelled',
        'The pickup at ' || new.pickup_address || ' for ' || slot_text || ' was cancelled.',
        payload
      );
    end if;

    return new;
  end if;

  case new.status
    when 'assigned' then
      title := 'Collector assigned';
      body := 'A collector has taken your pickup for ' || slot_text || '.';
    when 'accepted' then
      title := 'Pickup confirmed';
      body := 'Your collector confirmed the pickup for ' || slot_text || '.';
    when 'on_the_way' then
      title := 'Collector on the way';
      body := 'Your collector is heading to ' || new.pickup_address || '.';
    when 'arrived' then
      title := 'Collector has arrived';
      body := 'Your collector is at the pickup point.';
    when 'awaiting_payment' then
      kind := 'payment';
      title := 'Payment due';
      body := 'Your waste has been collected. Amount due: '
        || coalesce(new.currency, 'GHS') || ' ' || to_char(new.final_price, 'FM999999990.00') || '.';
    when 'completed' then
      kind := 'payment';
      title := 'Pickup completed';
      body := 'Payment received. Thank you for using Borlaman.';
    else
      return new;
  end case;

  insert into public.notifications (user_id, type, title, body, data)
  values (new.client_id, kind, title, body, payload);

  if new.status = 'completed' and collector_user_id is not null then
    insert into public.notifications (user_id, type, title, body, data)
    values (
      collector_user_id,
      'payment',
      'Payment received',
      'The resident paid ' || coalesce(new.currency, 'GHS') || ' '
        || to_char(new.final_price, 'FM999999990.00') || ' for ' || new.pickup_address || '.',
      payload
    );
  end if;

  return new;
end;
$$;
