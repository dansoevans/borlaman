-- Features: per-request history log, rescheduling, cash payments, collector
-- details for residents, chat and verification alerts, GhanaPostGPS address.

-- ---------------------------------------------------------------------------
-- Digital address (GhanaPostGPS, e.g. GA-183-8164)
-- ---------------------------------------------------------------------------
alter table public.requests add column if not exists digital_address text
  check (digital_address is null or digital_address ~ '^[A-Z]{2}-?[0-9]{3,4}-?[0-9]{3,4}$');

-- ---------------------------------------------------------------------------
-- History log: one row per status change, reschedule or note
-- ---------------------------------------------------------------------------
create table if not exists public.request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  event text not null,
  actor_id uuid references public.profiles(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_request_events_request on public.request_events (request_id, created_at);

alter table public.request_events enable row level security;

drop policy if exists "Participants can read request history" on public.request_events;
create policy "Participants can read request history"
on public.request_events for select to authenticated
using (
  public.auth_user_is_request_participant(request_id)
  or exists (
    select 1 from public.requests r
    where r.id = request_events.request_id and public.auth_user_is_admin_of(r.business_id)
  )
);

grant select on public.request_events to authenticated;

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
      new.status,
      auth.uid(),
      case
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

drop trigger if exists log_request_event on public.requests;
create trigger log_request_event
after insert or update on public.requests
for each row execute function public.log_request_event();

-- Backfill history for requests that already exist.
insert into public.request_events (request_id, event, actor_id, created_at)
select r.id, 'pending', r.client_id, r.created_at
from public.requests r
where not exists (select 1 from public.request_events e where e.request_id = r.id);

-- ---------------------------------------------------------------------------
-- Reschedule (residents, before the collector sets off)
-- ---------------------------------------------------------------------------
create or replace function public.reschedule_request(p_request_id uuid, p_date date, p_time text)
returns public.requests
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.requests;
  collector_user uuid;
begin
  select * into target from public.requests where id = p_request_id for update;

  if target.id is null or target.client_id is distinct from auth.uid() then
    raise exception 'Pickup not found' using errcode = '42501';
  end if;

  if target.status not in ('pending', 'assigned', 'accepted') then
    raise exception 'This pickup can no longer be rescheduled' using errcode = '23514';
  end if;

  if p_date < current_date or p_date > current_date + 30 then
    raise exception 'Choose a day within the next 30 days' using errcode = '23514';
  end if;

  if p_time !~ '^(1[0-2]|[1-9]):00 (AM|PM)$' then
    raise exception 'Choose one of the listed time slots' using errcode = '23514';
  end if;

  update public.requests
  set scheduled_date = p_date, scheduled_time = p_time
  where id = p_request_id
  returning * into target;

  if target.collector_id is not null then
    select user_id into collector_user from public.collectors where id = target.collector_id;
    insert into public.notifications (user_id, type, title, body, data)
    values (
      collector_user,
      'status_update',
      'Pickup rescheduled',
      'The pickup at ' || target.pickup_address || ' moved to '
        || to_char(p_date, 'Dy DD Mon') || ' at ' || p_time || '.',
      jsonb_build_object('request_id', target.id, 'status', target.status)
    );
  end if;

  return target;
end;
$$;

revoke execute on function public.reschedule_request(uuid, date, text) from public, anon;
grant execute on function public.reschedule_request(uuid, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Cash payment, confirmed by the collector who did the pickup
-- ---------------------------------------------------------------------------
create or replace function public.confirm_cash_payment(p_request_id uuid)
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

  if target.status <> 'awaiting_payment' then
    raise exception 'This pickup is not waiting for payment' using errcode = '23514';
  end if;

  insert into public.transactions (
    request_id, business_id, client_id, collector_id, amount, currency,
    payment_provider, payment_method, payment_status
  )
  values (
    target.id, target.business_id, target.client_id, target.collector_id, target.final_price,
    coalesce(target.currency, 'GHS'), 'cash', 'cash', 'paid'
  );

  update public.requests set status = 'completed' where id = p_request_id returning * into target;

  update public.collectors
  set total_completed = coalesce(total_completed, 0) + 1,
      total_earnings = coalesce(total_earnings, 0) + coalesce(target.final_price, 0)
  where id = my_collector;

  return target;
end;
$$;

revoke execute on function public.confirm_cash_payment(uuid) from public, anon;
grant execute on function public.confirm_cash_payment(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Collector details for the resident whose pickup they took
-- ---------------------------------------------------------------------------
create or replace function public.get_request_collector(p_request_id uuid)
returns table (full_name text, phone text, avatar_url text, avg_rating numeric, total_completed integer, vehicle_info jsonb)
language sql
stable
security definer
set search_path = public
as $$
  select p.full_name, p.phone, p.avatar_url, c.avg_rating, c.total_completed, c.vehicle_info
  from public.requests r
  join public.collectors c on c.id = r.collector_id
  join public.profiles p on p.id = c.user_id
  where r.id = p_request_id
    and r.client_id = auth.uid()
    and r.status <> 'cancelled'
$$;

revoke execute on function public.get_request_collector(uuid) from public, anon;
grant execute on function public.get_request_collector(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Alerts for new chat messages and collector verification
-- ---------------------------------------------------------------------------
create or replace function public.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.requests;
  recipient uuid;
  sender_name text;
begin
  select * into r from public.requests where id = new.request_id;
  if r.id is null then
    return new;
  end if;

  if new.sender_id = r.client_id then
    select user_id into recipient from public.collectors where id = r.collector_id;
  else
    recipient := r.client_id;
  end if;

  if recipient is null then
    return new;
  end if;

  select split_part(full_name, ' ', 1) into sender_name from public.profiles where id = new.sender_id;

  insert into public.notifications (user_id, type, title, body, data)
  values (
    recipient,
    'chat',
    coalesce(nullif(sender_name, ''), 'New message'),
    left(new.content, 140),
    jsonb_build_object('request_id', r.id, 'screen', 'chat')
  );

  return new;
end;
$$;

drop trigger if exists notify_new_message on public.messages;
create trigger notify_new_message
after insert on public.messages
for each row execute function public.notify_new_message();

create or replace function public.notify_collector_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_verified and not coalesce(old.is_verified, false) then
    insert into public.notifications (user_id, type, title, body, data)
    values (new.user_id, 'system', 'You''re verified', 'You can now see and accept pickup requests.', '{}'::jsonb);
  end if;
  return new;
end;
$$;

drop trigger if exists notify_collector_verified on public.collectors;
create trigger notify_collector_verified
after update of is_verified on public.collectors
for each row execute function public.notify_collector_verified();

revoke execute on function public.log_request_event() from public, anon, authenticated;
revoke execute on function public.notify_new_message() from public, anon, authenticated;
revoke execute on function public.notify_collector_verified() from public, anon, authenticated;

alter publication supabase_realtime add table public.request_events;
