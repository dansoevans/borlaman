-- A collector who can't make a pickup hands it back: it returns to pending with no collector,
-- so it shows up on every collector's feed again instead of being cancelled for the resident.

-- 1. Allow active -> pending, but only when the collector is removed in the same update.
create or replace function public.validate_request_status_transition()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  if tg_op = 'UPDATE' and old.status is distinct from new.status then
    if not (
      (old.status = 'pending' and new.status in ('assigned', 'cancelled')) or
      (old.status = 'assigned' and new.status in ('accepted', 'cancelled')) or
      (old.status = 'accepted' and new.status in ('on_the_way', 'cancelled')) or
      (old.status = 'on_the_way' and new.status in ('arrived', 'cancelled')) or
      (old.status = 'arrived' and new.status in ('picked_up', 'cancelled')) or
      (old.status in ('assigned', 'accepted', 'on_the_way', 'arrived') and new.status = 'pending') or
      (old.status = 'picked_up' and new.status = 'awaiting_payment') or
      (old.status = 'awaiting_payment' and new.status = 'completed')
    ) then
      raise exception 'Invalid request status transition: % -> %', old.status, new.status
        using errcode = '23514';
    end if;

    if new.status = 'pending' and new.collector_id is not null then
      raise exception 'A pickup goes back to pending only when its collector is removed'
        using errcode = '23514';
    end if;

    if new.status = 'assigned' and new.collector_id is null then
      raise exception 'collector_id is required when assigning a request'
        using errcode = '23514';
    end if;

    if new.status = 'picked_up' and new.weight_kg is null then
      raise exception 'Record the weight when marking a pickup as collected'
        using errcode = '23514';
    end if;

    if new.status = 'awaiting_payment' and coalesce(new.final_price, 0) <= 0 then
      raise exception 'A final price is required before requesting payment'
        using errcode = '23514';
    end if;

    if new.status = 'pending' then
      new.assigned_at = null;
    elsif new.status = 'assigned' then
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

-- 2. The assigned collector hands the pickup back. Collectors can't clear collector_id
--    through RLS, so this runs as definer after checking the caller owns the pickup.
create or replace function public.release_request(p_request_id uuid)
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

  if target.status not in ('assigned', 'accepted', 'on_the_way', 'arrived') then
    raise exception 'This pickup can no longer be handed back' using errcode = '23514';
  end if;

  update public.requests
  set status = 'pending', collector_id = null, assigned_at = null
  where id = p_request_id
  returning * into target;

  return target;
end;
$$;

revoke execute on function public.release_request(uuid) from public, anon;
grant execute on function public.release_request(uuid) to authenticated;

-- 3. History: record a hand-back as "released" rather than a second "pending".
create or replace function public.log_request_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.request_events (request_id, event, actor_id, details)
    values (new.id, 'pending', auth.uid(), jsonb_build_object('scheduled_date', new.scheduled_date, 'scheduled_time', new.scheduled_time));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.request_events (request_id, event, actor_id, details)
    values (
      new.id,
      case when new.status = 'pending' then 'released' else new.status end,
      auth.uid(),
      case
        when new.status = 'pending' then jsonb_build_object('from_status', old.status, 'collector_id', old.collector_id)
        when new.status = 'cancelled' then jsonb_build_object('reason', new.cancel_reason)
        when new.status in ('picked_up', 'awaiting_payment') then jsonb_build_object('weight_kg', new.weight_kg, 'final_price', new.final_price)
        else '{}'::jsonb
      end
    );
  end if;

  if new.scheduled_date is distinct from old.scheduled_date or new.scheduled_time is distinct from old.scheduled_time then
    insert into public.request_events (request_id, event, actor_id, details)
    values (
      new.id,
      'rescheduled',
      auth.uid(),
      jsonb_build_object(
        'from_date', old.scheduled_date, 'from_time', old.scheduled_time,
        'to_date', new.scheduled_date, 'to_time', new.scheduled_time
      )
    );
  end if;

  return new;
end;
$$;

-- 4. Alerts: tell the resident, put it back in front of the other collectors, and tell the
--    old collector if someone else (an admin) took it off them.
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
