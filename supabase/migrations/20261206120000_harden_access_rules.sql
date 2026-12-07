-- Hardens row level security.
--
-- 1. Several policies looked up profiles/collectors/requests from inside other
--    policies on those same tables (profiles -> profiles, collectors <-> requests).
--    Postgres rejects that with "infinite recursion detected in policy". The
--    policies below call SECURITY DEFINER helpers instead, which read the caller's
--    own rows without re-entering row level security.
-- 2. Users could update every column of their own profile (including role and
--    business_id) and collectors could set their own rating, earnings,
--    verification and per-kg rate. Guard triggers now reserve those columns for
--    the server or an administrator.
-- 3. Only verified collectors can see or claim pending requests, because those
--    rows carry residents' addresses and phone numbers.
-- 4. Storage buckets get policies so uploads work and stay private.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- True when the statement comes from the server (service role, a migration, or a
-- SECURITY DEFINER function acting on the user's behalf) rather than directly
-- from a signed-in or anonymous API user. Must stay SECURITY INVOKER.
create or replace function public.is_trusted_db_caller()
returns boolean
language sql
stable
as $$
  select current_user not in ('authenticated', 'anon')
$$;

create or replace function public.auth_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.auth_user_business_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select business_id from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.auth_user_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active and role = 'super_admin'
  )
$$;

-- Super admins administer every business; business admins only their own.
create or replace function public.auth_user_is_admin_of(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and is_active
      and (
        role = 'super_admin'
        or (role = 'business_admin' and business_id = target_business_id)
      )
  )
$$;

create or replace function public.auth_user_collector_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
  from public.collectors c
  join public.profiles p on p.id = c.user_id
  where c.user_id = auth.uid() and p.is_active
$$;

create or replace function public.auth_user_is_verified_collector_for(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.collectors c
    join public.profiles p on p.id = c.user_id
    where c.user_id = auth.uid()
      and p.is_active
      and p.role = 'collector'
      and c.is_verified
      and c.business_id = target_business_id
  )
$$;

create or replace function public.auth_user_has_active_job_with(target_collector_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.requests r
    where r.collector_id = target_collector_id
      and r.client_id = auth.uid()
      and r.status in ('assigned', 'accepted', 'on_the_way', 'arrived', 'picked_up', 'awaiting_payment')
  )
$$;

create or replace function public.auth_user_is_request_participant(target_request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.requests r
    where r.id = target_request_id
      and (
        r.client_id = auth.uid()
        or (r.collector_id is not null and r.collector_id = public.auth_user_collector_id())
      )
  )
$$;

create or replace function public.collector_business_id(target_collector_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select business_id from public.collectors where id = target_collector_id
$$;

-- A request photo is readable by the request's participants and business admins,
-- and only if it was uploaded by one of the participants (the first folder of the
-- object path is the uploader's user id).
create or replace function public.auth_user_can_view_request_photo(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.requests r
    left join public.collectors c on c.id = r.collector_id
    where object_name = any (r.pickup_photos)
      and split_part(object_name, '/', 1) in (r.client_id::text, coalesce(c.user_id::text, ''))
      and (
        r.client_id = auth.uid()
        or c.user_id = auth.uid()
        or public.auth_user_is_admin_of(r.business_id)
      )
  )
$$;

-- Policies only call these for signed-in users; keep them away from anonymous
-- API calls.
revoke execute on function
  public.auth_user_role(),
  public.auth_user_business_id(),
  public.auth_user_is_super_admin(),
  public.auth_user_is_admin_of(uuid),
  public.auth_user_collector_id(),
  public.auth_user_is_verified_collector_for(uuid),
  public.auth_user_has_active_job_with(uuid),
  public.auth_user_is_request_participant(uuid),
  public.collector_business_id(uuid),
  public.auth_user_can_view_request_photo(text)
from public, anon;

grant execute on function
  public.auth_user_role(),
  public.auth_user_business_id(),
  public.auth_user_is_super_admin(),
  public.auth_user_is_admin_of(uuid),
  public.auth_user_collector_id(),
  public.auth_user_is_verified_collector_for(uuid),
  public.auth_user_has_active_job_with(uuid),
  public.auth_user_is_request_participant(uuid),
  public.collector_business_id(uuid),
  public.auth_user_can_view_request_photo(text)
to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Sign-up: ignore unknown or inactive business ids instead of failing the sign-up
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  requested_business_id uuid;
  resolved_business_id uuid;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'client');

  if requested_role not in ('client', 'collector') then
    requested_role := 'client';
  end if;

  begin
    requested_business_id := nullif(new.raw_user_meta_data ->> 'business_id', '')::uuid;
  exception
    when invalid_text_representation then
      requested_business_id := null;
  end;

  select id into resolved_business_id
  from public.businesses
  where id = requested_business_id and is_active;

  if resolved_business_id is null then
    select id into resolved_business_id
    from public.businesses
    where slug = 'borlaman'
    limit 1;
  end if;

  insert into public.profiles (id, role, business_id, full_name, phone, avatar_url)
  values (
    new.id,
    requested_role,
    resolved_business_id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1), 'Borlaman User'),
    new.phone,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  -- New collectors start unverified: a business admin must verify them before
  -- they can see residents' requests.
  if requested_role = 'collector' then
    insert into public.collectors (user_id, business_id, per_kg_rate, currency)
    values (new.id, resolved_business_id, 8.00, 'GHS')
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Column guards
-- ---------------------------------------------------------------------------

create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
as $$
begin
  if public.is_trusted_db_caller() or public.auth_user_is_super_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.role is distinct from old.role
    or new.business_id is distinct from old.business_id
    or new.phone_verified is distinct from old.phone_verified
    or new.is_active is distinct from old.is_active
    or new.created_at is distinct from old.created_at then
    raise exception 'Only an administrator can change role, business, phone verification or account status'
      using errcode = '42501';
  end if;

  if new.phone is distinct from old.phone then
    new.phone_verified := false;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_profile_columns on public.profiles;
create trigger guard_profile_columns
before update on public.profiles
for each row execute function public.guard_profile_columns();

create or replace function public.guard_collector_columns()
returns trigger
language plpgsql
as $$
begin
  if public.is_trusted_db_caller() or public.auth_user_is_super_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.user_id is distinct from old.user_id
    or new.business_id is distinct from old.business_id
    or new.total_completed is distinct from old.total_completed
    or new.total_earnings is distinct from old.total_earnings
    or new.avg_rating is distinct from old.avg_rating
    or new.acceptance_rate is distinct from old.acceptance_rate
    or new.created_at is distinct from old.created_at then
    raise exception 'Collector stats, owner and business are maintained by the server'
      using errcode = '42501';
  end if;

  if (new.per_kg_rate is distinct from old.per_kg_rate or new.is_verified is distinct from old.is_verified)
    and not public.auth_user_is_admin_of(old.business_id) then
    raise exception 'Only a business admin can change a collector''s per-kg rate or verification'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_collector_columns on public.collectors;
create trigger guard_collector_columns
before update on public.collectors
for each row execute function public.guard_collector_columns();

create or replace function public.guard_business_columns()
returns trigger
language plpgsql
as $$
begin
  if public.is_trusted_db_caller() or public.auth_user_is_super_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.slug is distinct from old.slug
    or new.commission_rate is distinct from old.commission_rate
    or new.is_active is distinct from old.is_active
    or new.created_at is distinct from old.created_at then
    raise exception 'Only a platform administrator can change a business''s slug, commission or status'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_business_columns on public.businesses;
create trigger guard_business_columns
before update on public.businesses
for each row execute function public.guard_business_columns();

-- Ratings are written by clients, so the rating roll-up must run as the owner to
-- update the collector row past row level security and the guard above.
create or replace function public.refresh_collector_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.collectors
  set avg_rating = coalesce((
        select round(avg(rating)::numeric, 2)
        from public.ratings
        where to_collector_id = new.to_collector_id
      ), 0),
      total_completed = greatest(total_completed, (
        select count(*)
        from public.requests
        where collector_id = new.to_collector_id
          and status = 'completed'
      ))
  where id = new.to_collector_id;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

grant update on public.businesses to authenticated;

-- Chat participants may only mark messages read, not rewrite them.
revoke update on public.messages from authenticated;
grant update (is_read) on public.messages to authenticated;

-- Notification owners may only mark notifications read.
revoke update on public.notifications from authenticated;
grant update (is_read, read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

-- businesses
drop policy if exists "Business admins can update their business" on public.businesses;
create policy "Business admins can update their business"
on public.businesses for update
to authenticated
using (public.auth_user_is_admin_of(id))
with check (public.auth_user_is_admin_of(id));

-- profiles
drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
on public.profiles for select
to authenticated
using (
  id = (select auth.uid())
  or public.auth_user_is_admin_of(business_id)
);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- collectors
drop policy if exists "Business members can read collectors" on public.collectors;
create policy "Business members can read collectors"
on public.collectors for select
to authenticated
using (
  user_id = (select auth.uid())
  or public.auth_user_is_admin_of(business_id)
);

drop policy if exists "Clients can read active assigned collectors" on public.collectors;
create policy "Clients can read active assigned collectors"
on public.collectors for select
to authenticated
using (public.auth_user_has_active_job_with(id));

drop policy if exists "Collectors can update own collector row" on public.collectors;
create policy "Collectors can update own collector row"
on public.collectors for update
to authenticated
using (
  user_id = (select auth.uid())
  or public.auth_user_is_admin_of(business_id)
)
with check (
  user_id = (select auth.uid())
  or public.auth_user_is_admin_of(business_id)
);

-- requests
drop policy if exists "Clients collectors and admins can read relevant requests" on public.requests;
create policy "Clients collectors and admins can read relevant requests"
on public.requests for select
to authenticated
using (
  client_id = (select auth.uid())
  or (
    status = 'pending'
    and collector_id is null
    and public.auth_user_is_verified_collector_for(business_id)
  )
  or (collector_id is not null and collector_id = public.auth_user_collector_id())
  or public.auth_user_is_admin_of(business_id)
);

drop policy if exists "Clients can create own requests" on public.requests;
create policy "Clients can create own requests"
on public.requests for insert
to authenticated
with check (
  client_id = (select auth.uid())
  and status = 'pending'
  and collector_id is null
  and public.auth_user_role() = 'client'
  and business_id = public.auth_user_business_id()
);

drop policy if exists "Collectors can claim and progress own requests" on public.requests;
create policy "Collectors can claim and progress own requests"
on public.requests for update
to authenticated
using (
  (
    status = 'pending'
    and collector_id is null
    and public.auth_user_is_verified_collector_for(business_id)
  )
  or (collector_id is not null and collector_id = public.auth_user_collector_id())
)
with check (
  collector_id = public.auth_user_collector_id()
  and status in ('assigned', 'accepted', 'on_the_way', 'arrived', 'picked_up', 'awaiting_payment', 'cancelled')
);

drop policy if exists "Business admins can manage business requests" on public.requests;
create policy "Business admins can manage business requests"
on public.requests for update
to authenticated
using (public.auth_user_is_admin_of(business_id))
with check (public.auth_user_is_admin_of(business_id));

-- collector_locations
drop policy if exists "Collectors can insert own location logs" on public.collector_locations;
create policy "Collectors can insert own location logs"
on public.collector_locations for insert
to authenticated
with check (collector_id = public.auth_user_collector_id());

drop policy if exists "Participants can read relevant location logs" on public.collector_locations;
create policy "Participants can read relevant location logs"
on public.collector_locations for select
to authenticated
using (
  collector_id = public.auth_user_collector_id()
  or exists (
    select 1 from public.requests r
    where r.id = collector_locations.request_id
      and r.client_id = (select auth.uid())
      and r.collector_id = collector_locations.collector_id
      and r.status in ('accepted', 'on_the_way', 'arrived', 'picked_up', 'awaiting_payment')
  )
  or public.auth_user_is_admin_of(public.collector_business_id(collector_id))
);

-- transactions
drop policy if exists "Participants and admins can read transactions" on public.transactions;
create policy "Participants and admins can read transactions"
on public.transactions for select
to authenticated
using (
  client_id = (select auth.uid())
  or (collector_id is not null and collector_id = public.auth_user_collector_id())
  or public.auth_user_is_admin_of(business_id)
);

-- ratings
drop policy if exists "Request participants can read ratings" on public.ratings;
create policy "Request participants can read ratings"
on public.ratings for select
to authenticated
using (
  from_user_id = (select auth.uid())
  or to_collector_id = public.auth_user_collector_id()
  or public.auth_user_is_admin_of(public.collector_business_id(to_collector_id))
);

-- messages
drop policy if exists "Request participants can read messages" on public.messages;
create policy "Request participants can read messages"
on public.messages for select
to authenticated
using (
  public.auth_user_is_request_participant(request_id)
  or exists (
    select 1 from public.requests r
    where r.id = messages.request_id
      and public.auth_user_is_admin_of(r.business_id)
  )
);

drop policy if exists "Request participants can send messages" on public.messages;
create policy "Request participants can send messages"
on public.messages for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and public.auth_user_is_request_participant(request_id)
  and exists (
    select 1 from public.requests r
    where r.id = messages.request_id
      and r.status in ('assigned', 'accepted', 'on_the_way', 'arrived', 'picked_up', 'awaiting_payment')
  )
);

drop policy if exists "Message recipients can mark messages read" on public.messages;
create policy "Message recipients can mark messages read"
on public.messages for update
to authenticated
using (public.auth_user_is_request_participant(request_id))
with check (public.auth_user_is_request_participant(request_id));

-- ---------------------------------------------------------------------------
-- Storage
-- Objects are stored under "<uploader user id>/<file name>".
-- ---------------------------------------------------------------------------

drop policy if exists "Signed-in users can read avatars" on storage.objects;
create policy "Signed-in users can read avatars"
on storage.objects for select
to authenticated
using (bucket_id = 'avatars');

drop policy if exists "Users can upload own avatar" on storage.objects;
create policy "Users can upload own avatar"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can replace own avatar" on storage.objects;
create policy "Users can replace own avatar"
on storage.objects for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can delete own avatar" on storage.objects;
create policy "Users can delete own avatar"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can upload own request photos" on storage.objects;
create policy "Users can upload own request photos"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'request-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Participants can read request photos" on storage.objects;
create policy "Participants can read request photos"
on storage.objects for select
to authenticated
using (
  bucket_id = 'request-photos'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or public.auth_user_can_view_request_photo(name)
  )
);

drop policy if exists "Users can delete own request photos" on storage.objects;
create policy "Users can delete own request photos"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'request-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
