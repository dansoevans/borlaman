create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('status_update', 'new_request', 'payment', 'system', 'chat', 'reminder')),
  title text not null,
  body text not null,
  data jsonb default '{}'::jsonb,
  is_read boolean default false,
  read_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id),
  business_id uuid not null references public.businesses(id),
  client_id uuid not null references public.profiles(id),
  collector_id uuid references public.collectors(id),
  amount numeric(10,2) not null,
  platform_commission numeric(10,2) not null,
  business_share numeric(10,2) not null,
  currency text default 'GHS',
  payment_provider text default 'paystack',
  payment_method text,
  payment_status text default 'pending' check (payment_status in ('pending', 'processing', 'paid', 'failed', 'refunded')),
  provider_reference text unique,
  provider_data jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id),
  from_user_id uuid not null references public.profiles(id),
  to_collector_id uuid not null references public.collectors(id),
  rating smallint not null check (rating between 1 and 5),
  review text,
  created_at timestamptz default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id),
  sender_id uuid not null references public.profiles(id),
  content text not null,
  is_read boolean default false,
  created_at timestamptz default now()
);

create index if not exists idx_notifications_user on public.notifications (user_id, is_read, created_at desc);
create index if not exists idx_transactions_request on public.transactions (request_id);
create index if not exists idx_transactions_client on public.transactions (client_id, payment_status, created_at desc);
create index if not exists idx_transactions_business on public.transactions (business_id, payment_status, created_at desc);
create unique index if not exists idx_ratings_unique on public.ratings (request_id, from_user_id);
create index if not exists idx_ratings_collector on public.ratings (to_collector_id, created_at desc);
create index if not exists idx_messages_request on public.messages (request_id, created_at);

drop trigger if exists set_transactions_updated_at on public.transactions;
create trigger set_transactions_updated_at
before update on public.transactions
for each row execute function public.set_updated_at();

grant select, update on public.notifications to authenticated;
grant select on public.transactions to authenticated;
grant select, insert on public.ratings to authenticated;
grant select, insert, update on public.messages to authenticated;

alter table public.notifications enable row level security;
alter table public.transactions enable row level security;
alter table public.ratings enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Users can read own notifications" on public.notifications;
create policy "Users can read own notifications"
on public.notifications for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Users can mark own notifications read" on public.notifications;
create policy "Users can mark own notifications read"
on public.notifications for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Participants and admins can read transactions" on public.transactions;
create policy "Participants and admins can read transactions"
on public.transactions for select
to authenticated
using (
  client_id = (select auth.uid())
  or exists (
    select 1 from public.collectors c
    where c.id = transactions.collector_id
      and c.user_id = (select auth.uid())
  )
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.business_id = transactions.business_id
      and p.role in ('business_admin', 'super_admin')
  )
);

drop policy if exists "Request participants can read ratings" on public.ratings;
create policy "Request participants can read ratings"
on public.ratings for select
to authenticated
using (
  from_user_id = (select auth.uid())
  or exists (
    select 1 from public.collectors c
    where c.id = ratings.to_collector_id
      and c.user_id = (select auth.uid())
  )
  or exists (
    select 1 from public.requests r
    join public.profiles p on p.business_id = r.business_id
    where r.id = ratings.request_id
      and p.id = (select auth.uid())
      and p.role in ('business_admin', 'super_admin')
  )
);

drop policy if exists "Clients can rate completed requests once" on public.ratings;
create policy "Clients can rate completed requests once"
on public.ratings for insert
to authenticated
with check (
  from_user_id = (select auth.uid())
  and exists (
    select 1 from public.requests r
    where r.id = ratings.request_id
      and r.client_id = (select auth.uid())
      and r.collector_id = ratings.to_collector_id
      and r.status = 'completed'
  )
);

drop policy if exists "Request participants can read messages" on public.messages;
create policy "Request participants can read messages"
on public.messages for select
to authenticated
using (
  exists (
    select 1 from public.requests r
    left join public.collectors c on c.id = r.collector_id
    where r.id = messages.request_id
      and (
        r.client_id = (select auth.uid())
        or c.user_id = (select auth.uid())
        or exists (
          select 1 from public.profiles p
          where p.id = (select auth.uid())
            and p.business_id = r.business_id
            and p.role in ('business_admin', 'super_admin')
        )
      )
  )
);

drop policy if exists "Request participants can send messages" on public.messages;
create policy "Request participants can send messages"
on public.messages for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.requests r
    left join public.collectors c on c.id = r.collector_id
    where r.id = messages.request_id
      and r.status in ('assigned', 'accepted', 'on_the_way', 'arrived', 'picked_up', 'awaiting_payment')
      and (
        r.client_id = (select auth.uid())
        or c.user_id = (select auth.uid())
      )
  )
);

drop policy if exists "Message recipients can mark messages read" on public.messages;
create policy "Message recipients can mark messages read"
on public.messages for update
to authenticated
using (
  exists (
    select 1 from public.requests r
    left join public.collectors c on c.id = r.collector_id
    where r.id = messages.request_id
      and (
        r.client_id = (select auth.uid())
        or c.user_id = (select auth.uid())
      )
  )
)
with check (
  exists (
    select 1 from public.requests r
    left join public.collectors c on c.id = r.collector_id
    where r.id = messages.request_id
      and (
        r.client_id = (select auth.uid())
        or c.user_id = (select auth.uid())
      )
  )
);

create or replace function public.refresh_collector_rating()
returns trigger
language plpgsql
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

drop trigger if exists refresh_collector_rating on public.ratings;
create trigger refresh_collector_rating
after insert on public.ratings
for each row execute function public.refresh_collector_rating();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.notifications;
    alter publication supabase_realtime add table public.transactions;
    alter publication supabase_realtime add table public.ratings;
    alter publication supabase_realtime add table public.messages;
  end if;
exception
  when duplicate_object then null;
end;
$$;
