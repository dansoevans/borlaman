-- Notifies people when a request changes, and delivers every notification as a
-- push message to the recipient's device.
--
-- Request events -> rows in public.notifications (in-app inbox, realtime)
-- New notification row -> Expo push API via pg_net (no Edge Function hop)
--
-- Optional: if the Expo project enforces push security, store an access token in
-- Supabase Vault under the name 'expo_access_token' and it will be sent along.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- Request events -> notifications
-- ---------------------------------------------------------------------------

create or replace function public.notify_request_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  collector_user_id uuid;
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

  -- New booking: tell the business's verified collectors.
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
      -- picked_up is immediately followed by awaiting_payment; one message is enough.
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

drop trigger if exists notify_request_events on public.requests;
create trigger notify_request_events
after insert or update of status on public.requests
for each row execute function public.notify_request_events();

-- ---------------------------------------------------------------------------
-- Notifications -> push
-- ---------------------------------------------------------------------------

create or replace function public.send_push_for_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  token text;
  prefs jsonb;
  access_token text;
  headers jsonb := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json');
begin
  select push_token, notification_prefs
  into token, prefs
  from public.profiles
  where id = new.user_id and is_active;

  if token is null or token !~ '^Expo(nent)?PushToken\[.+\]$' then
    return new;
  end if;

  -- Respect the "status updates" switch; payment and system messages always go.
  if new.type in ('status_update', 'new_request')
    and coalesce((prefs ->> 'status_updates')::boolean, true) = false then
    return new;
  end if;

  begin
    select decrypted_secret into access_token
    from vault.decrypted_secrets
    where name = 'expo_access_token'
    limit 1;
  exception
    when others then
      access_token := null;
  end;

  if access_token is not null then
    headers := headers || jsonb_build_object('Authorization', 'Bearer ' || access_token);
  end if;

  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := jsonb_build_object(
      'to', token,
      'title', new.title,
      'body', new.body,
      'sound', 'default',
      'channelId', 'default',
      'data', coalesce(new.data, '{}'::jsonb) || jsonb_build_object('notification_id', new.id, 'type', new.type)
    ),
    headers := headers
  );

  return new;
exception
  when others then
    -- A push failure must never block the in-app notification.
    raise warning 'Push dispatch failed for notification %: %', new.id, sqlerrm;
    return new;
end;
$$;

drop trigger if exists send_push_for_notification on public.notifications;
create trigger send_push_for_notification
after insert on public.notifications
for each row execute function public.send_push_for_notification();
