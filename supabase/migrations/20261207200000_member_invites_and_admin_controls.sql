-- Invites for collectors and business admins, and the controls admins need to
-- manage the people in their business.
--
-- An admin creates an invite (email + one-time code). The invitee redeems it
-- through the accept-invite Edge Function, which creates a confirmed
-- email/password account; handle_new_user then gives that account the invited
-- role, business, rate and areas. Collectors added this way start verified.

create table if not exists public.member_invites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  role text not null check (role in ('collector', 'business_admin')),
  email text not null check (email = lower(btrim(email)) and email like '%_@_%'),
  full_name text not null check (length(btrim(full_name)) >= 2),
  phone text,
  per_kg_rate numeric(10,2) check (per_kg_rate is null or per_kg_rate > 0),
  service_areas text[] not null default '{}',
  code text not null unique default upper(encode(extensions.gen_random_bytes(5), 'hex')),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid references public.profiles(id) on delete set null,
  revoked_at timestamptz
);

create unique index if not exists member_invites_one_open_per_email
  on public.member_invites (business_id, email)
  where accepted_at is null and revoked_at is null;

create index if not exists member_invites_business on public.member_invites (business_id, created_at desc);

alter table public.member_invites enable row level security;

drop policy if exists "Admins can read their business invites" on public.member_invites;
create policy "Admins can read their business invites"
on public.member_invites for select
to authenticated
using (public.auth_user_is_admin_of(business_id));

grant select on public.member_invites to authenticated;
-- Writes go through the functions below only.

-- ---------------------------------------------------------------------------
-- Creating and revoking invites
-- ---------------------------------------------------------------------------

create or replace function public.create_member_invite(
  invite_role text,
  invite_email text,
  invite_full_name text,
  invite_phone text default null,
  invite_per_kg_rate numeric default null,
  invite_service_areas text[] default '{}'
)
returns public.member_invites
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_business uuid;
  clean_email text := lower(btrim(coalesce(invite_email, '')));
  created public.member_invites;
begin
  select business_id into admin_business
  from public.profiles
  where id = auth.uid() and is_active and role in ('business_admin', 'super_admin');

  if admin_business is null or not public.auth_user_is_admin_of(admin_business) then
    raise exception 'Only a business admin can invite people' using errcode = '42501';
  end if;

  if invite_role not in ('collector', 'business_admin') then
    raise exception 'Invite a collector or an admin' using errcode = '22023';
  end if;

  if clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;

  if exists (select 1 from auth.users where lower(email) = clean_email) then
    raise exception 'Someone already has an account with this email' using errcode = '23505';
  end if;

  -- Replace any open invite for the same email so the newest code is the only one.
  update public.member_invites
  set revoked_at = now()
  where business_id = admin_business
    and email = clean_email
    and accepted_at is null
    and revoked_at is null;

  insert into public.member_invites (business_id, role, email, full_name, phone, per_kg_rate, service_areas, invited_by)
  values (
    admin_business,
    invite_role,
    clean_email,
    btrim(invite_full_name),
    nullif(btrim(coalesce(invite_phone, '')), ''),
    case when invite_role = 'collector' then invite_per_kg_rate end,
    coalesce(invite_service_areas, '{}'),
    auth.uid()
  )
  returning * into created;

  return created;
end;
$$;

create or replace function public.revoke_member_invite(invite_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.member_invites
  set revoked_at = now()
  where id = invite_id
    and accepted_at is null
    and revoked_at is null
    and public.auth_user_is_admin_of(business_id);

  if not found then
    raise exception 'Invite not found or already used' using errcode = 'P0002';
  end if;
end;
$$;

-- Used by the sign-up screens before creating the account, so a wrong code is
-- caught with a clear message. Needs both the email and the code.
create or replace function public.check_member_invite(invite_email text, invite_code text)
returns table (role text, full_name text, business_name text)
language sql
stable
security definer
set search_path = public
as $$
  select i.role, i.full_name, b.name
  from public.member_invites i
  join public.businesses b on b.id = i.business_id
  where i.email = lower(btrim(invite_email))
    and i.code = upper(btrim(invite_code))
    and i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now()
    and b.is_active
$$;

-- ---------------------------------------------------------------------------
-- New accounts: honour a valid invite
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
  invite public.member_invites;
  invite_code text := upper(btrim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
begin
  if invite_code <> '' then
    select * into invite
    from public.member_invites
    where code = invite_code
      and email = lower(coalesce(new.email, ''))
      and accepted_at is null
      and revoked_at is null
      and expires_at > now()
    for update;

    if not found then
      raise exception 'This invite code is not valid for this email' using errcode = '22023';
    end if;

    insert into public.profiles (id, role, business_id, full_name, phone)
    values (
      new.id,
      invite.role,
      invite.business_id,
      coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), invite.full_name),
      coalesce(new.phone, invite.phone)
    )
    on conflict (id) do nothing;

    if invite.role = 'collector' then
      insert into public.collectors (user_id, business_id, per_kg_rate, currency, service_areas, is_verified)
      values (new.id, invite.business_id, invite.per_kg_rate, 'GHS', invite.service_areas, true)
      on conflict (user_id) do nothing;
    end if;

    update public.member_invites
    set accepted_at = now(), accepted_by = new.id
    where id = invite.id;

    return new;
  end if;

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

  -- Collectors who sign up on their own start unverified: a business admin
  -- must verify them before they can see residents' requests.
  if requested_role = 'collector' then
    insert into public.collectors (user_id, business_id, per_kg_rate, currency)
    values (new.id, resolved_business_id, 8.00, 'GHS')
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Suspending and reactivating people
-- ---------------------------------------------------------------------------

create or replace function public.admin_set_member_active(member_id uuid, active boolean)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.profiles;
  open_jobs integer := 0;
begin
  select * into target from public.profiles where id = member_id;

  if target.id is null or not public.auth_user_is_admin_of(target.business_id) then
    raise exception 'Person not found in your business' using errcode = 'P0002';
  end if;

  if target.id = auth.uid() then
    raise exception 'You cannot suspend your own account' using errcode = '42501';
  end if;

  if target.role = 'super_admin' then
    raise exception 'Platform administrators cannot be suspended here' using errcode = '42501';
  end if;

  update public.profiles set is_active = active where id = member_id;

  if target.role = 'collector' then
    if not active then
      update public.collectors set status = 'offline' where user_id = member_id;
    end if;

    select count(*) into open_jobs
    from public.requests r
    join public.collectors c on c.id = r.collector_id
    where c.user_id = member_id
      and r.status in ('assigned', 'accepted', 'on_the_way', 'arrived', 'picked_up', 'awaiting_payment');
  end if;

  -- The number of pickups still with this collector, so the admin can reassign them.
  return open_jobs;
end;
$$;

-- Admins see the email addresses of the people in their business (profiles
-- has no email column; auth.users is not readable from the apps).
create or replace function public.admin_member_emails()
returns table (id uuid, email text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, u.email::text
  from public.profiles p
  join auth.users u on u.id = p.id
  where public.auth_user_is_admin_of(p.business_id)
    and p.role in ('collector', 'business_admin', 'super_admin')
$$;

revoke all on function public.create_member_invite(text, text, text, text, numeric, text[]) from public, anon;
revoke all on function public.revoke_member_invite(uuid) from public, anon;
revoke all on function public.admin_set_member_active(uuid, boolean) from public, anon;
revoke all on function public.admin_member_emails() from public, anon;
revoke all on function public.check_member_invite(text, text) from public;
grant execute on function public.create_member_invite(text, text, text, text, numeric, text[]) to authenticated;
grant execute on function public.revoke_member_invite(uuid) to authenticated;
grant execute on function public.admin_set_member_active(uuid, boolean) to authenticated;
grant execute on function public.admin_member_emails() to authenticated;
grant execute on function public.check_member_invite(text, text) to anon, authenticated;
