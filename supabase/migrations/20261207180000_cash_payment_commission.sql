-- Cash payments record the platform commission and business share, like online payments do.
create or replace function public.confirm_cash_payment(p_request_id uuid)
returns public.requests
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.requests;
  my_collector uuid := public.auth_user_collector_id();
  rate numeric;
  commission numeric(10,2);
begin
  select * into target from public.requests where id = p_request_id for update;

  if target.id is null or my_collector is null or target.collector_id is distinct from my_collector then
    raise exception 'Pickup not found' using errcode = '42501';
  end if;

  if target.status <> 'awaiting_payment' then
    raise exception 'This pickup is not waiting for payment' using errcode = '23514';
  end if;

  select coalesce(commission_rate, 10) into rate from public.businesses where id = target.business_id;
  commission := round(coalesce(target.final_price, 0) * coalesce(rate, 10) / 100, 2);

  insert into public.transactions (
    request_id, business_id, client_id, collector_id, amount, platform_commission, business_share,
    currency, payment_provider, payment_method, payment_status
  )
  values (
    target.id, target.business_id, target.client_id, target.collector_id, coalesce(target.final_price, 0),
    commission, coalesce(target.final_price, 0) - commission,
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
