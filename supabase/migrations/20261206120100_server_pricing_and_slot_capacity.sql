-- Moves pricing to the database, replaces the one-pickup-per-slot limit with a
-- per-business capacity, stores the resident's contact phone, and stops API users
-- from rewriting request fields they do not own.

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------

alter table public.requests
  add column if not exists contact_phone text;

alter table public.requests
  drop constraint if exists requests_contact_phone_format;
alter table public.requests
  add constraint requests_contact_phone_format
  check (contact_phone is null or contact_phone ~ '^\+?[0-9][0-9 ()-]{6,19}$');

-- How many active (not cancelled) pickups a business accepts per time slot.
alter table public.businesses
  add column if not exists slot_capacity integer not null default 5;

alter table public.businesses
  drop constraint if exists businesses_slot_capacity_positive;
alter table public.businesses
  add constraint businesses_slot_capacity_positive check (slot_capacity > 0);

-- The old unique index allowed one pickup per slot per business (9 a day).
drop index if exists public.idx_requests_business_slot_active;
create index if not exists idx_requests_business_slot
  on public.requests (business_id, scheduled_date, scheduled_time)
  where status <> 'cancelled';

-- ---------------------------------------------------------------------------
-- Pricing
-- ---------------------------------------------------------------------------

create or replace function public.business_bin_price(target_business_id uuid, target_bin_size text)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select nullif(b.pricing_config ->> target_bin_size, '')::numeric
      from public.businesses b
      where b.id = target_business_id
    ),
    case target_bin_size
      when 'small' then 15
      when 'medium' then 30
      when 'large' then 50
    end
  )
$$;

create or replace function public.collector_per_kg_rate(target_collector_id uuid, target_business_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select c.per_kg_rate from public.collectors c where c.id = target_collector_id),
    (
      select nullif(b.pricing_config ->> 'default_per_kg_rate', '')::numeric
      from public.businesses b
      where b.id = target_business_id
    ),
    8
  )
$$;

revoke execute on function
  public.business_bin_price(uuid, text),
  public.collector_per_kg_rate(uuid, uuid)
from public, anon;

grant execute on function
  public.business_bin_price(uuid, text),
  public.collector_per_kg_rate(uuid, uuid)
to authenticated, service_role;

-- Prices come from the business's pricing config and the collector's per-kg rate,
-- never from the app. Values sent by API users are overwritten.
create or replace function public.apply_request_pricing()
returns trigger
language plpgsql
as $$
declare
  rate numeric;
begin
  if public.is_trusted_db_caller() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.estimated_price := public.business_bin_price(new.business_id, new.bin_size);
    new.weight_kg := null;
    new.per_kg_rate := null;
    new.final_price := null;
    return new;
  end if;

  new.estimated_price := old.estimated_price;

  if new.weight_kg is distinct from old.weight_kg then
    if new.status <> 'picked_up' then
      raise exception 'Weight can only be recorded while the pickup is being collected'
        using errcode = '23514';
    end if;

    if new.weight_kg is null or new.weight_kg <= 0 then
      raise exception 'Weight must be greater than zero'
        using errcode = '23514';
    end if;

    rate := public.collector_per_kg_rate(new.collector_id, new.business_id);
    new.per_kg_rate := rate;
    new.final_price := round(new.weight_kg * rate, 2);
  else
    new.per_kg_rate := old.per_kg_rate;
    new.final_price := old.final_price;
  end if;

  return new;
end;
$$;

drop trigger if exists apply_request_pricing on public.requests;
create trigger apply_request_pricing
before insert or update on public.requests
for each row execute function public.apply_request_pricing();

-- ---------------------------------------------------------------------------
-- Fields API users may not change
-- ---------------------------------------------------------------------------

create or replace function public.guard_request_columns()
returns trigger
language plpgsql
as $$
begin
  if public.is_trusted_db_caller() then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.client_id is distinct from old.client_id
    or new.business_id is distinct from old.business_id
    or new.created_at is distinct from old.created_at then
    raise exception 'A request''s client, business and creation time cannot be changed'
      using errcode = '42501';
  end if;

  -- Residents cannot pick or swap their collector.
  if old.client_id = auth.uid()
    and new.collector_id is distinct from old.collector_id
    and not public.auth_user_is_admin_of(old.business_id) then
    raise exception 'Residents cannot change the assigned collector'
      using errcode = '42501';
  end if;

  -- Record who actually cancelled.
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    new.cancelled_by := auth.uid();
  end if;

  return new;
end;
$$;

drop trigger if exists guard_request_columns on public.requests;
create trigger guard_request_columns
before update on public.requests
for each row execute function public.guard_request_columns();

-- ---------------------------------------------------------------------------
-- Status rules: same transitions as before, plus price checks
-- ---------------------------------------------------------------------------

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

    if new.status = 'picked_up' and new.weight_kg is null then
      raise exception 'Record the weight when marking a pickup as collected'
        using errcode = '23514';
    end if;

    if new.status = 'awaiting_payment' and coalesce(new.final_price, 0) <= 0 then
      raise exception 'A final price is required before requesting payment'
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

-- ---------------------------------------------------------------------------
-- Slot capacity
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER so the count covers every resident's bookings, not only the
-- rows the caller can see. The advisory lock serialises bookings for one slot so
-- two people cannot take the last place at the same time.
create or replace function public.enforce_slot_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  capacity integer;
  booked integer;
begin
  if new.status = 'cancelled' then
    return new;
  end if;

  if tg_op = 'UPDATE'
    and new.business_id = old.business_id
    and new.scheduled_date = old.scheduled_date
    and new.scheduled_time = old.scheduled_time then
    return new;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(new.business_id::text || '|' || new.scheduled_date::text || '|' || new.scheduled_time, 0)
  );

  select slot_capacity into capacity
  from public.businesses
  where id = new.business_id;

  select count(*) into booked
  from public.requests
  where business_id = new.business_id
    and scheduled_date = new.scheduled_date
    and scheduled_time = new.scheduled_time
    and status <> 'cancelled'
    and id <> new.id;

  if booked >= coalesce(capacity, 5) then
    raise exception 'The % slot on % is fully booked. Please choose another time.',
      new.scheduled_time, new.scheduled_date
      using errcode = '23P01';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_slot_capacity on public.requests;
create trigger enforce_slot_capacity
before insert or update of business_id, scheduled_date, scheduled_time on public.requests
for each row execute function public.enforce_slot_capacity();

-- Lets the booking screen grey out full slots without exposing other residents'
-- requests.
create or replace function public.get_full_slots(target_business_id uuid, target_date date)
returns setof text
language sql
stable
security definer
set search_path = public
as $$
  select r.scheduled_time
  from public.requests r
  join public.businesses b on b.id = r.business_id
  where r.business_id = target_business_id
    and r.scheduled_date = target_date
    and r.status <> 'cancelled'
  group by r.scheduled_time, b.slot_capacity
  having count(*) >= b.slot_capacity
$$;

revoke execute on function public.get_full_slots(uuid, date) from public, anon;
grant execute on function public.get_full_slots(uuid, date) to authenticated;
