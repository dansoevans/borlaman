-- Residents sign in with an SMS code. When Supabase Auth confirms a phone
-- number, copy it to the profile and mark it verified, so the app and
-- collectors can rely on profiles.phone without a separate verify step.

create or replace function public.sync_phone_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.phone_confirmed_at is not null and coalesce(new.phone, '') <> '' then
    update public.profiles
    set phone = '+' || ltrim(new.phone, '+'),
        phone_verified = true,
        updated_at = now()
    where id = new.id
      and (phone is distinct from '+' || ltrim(new.phone, '+') or not coalesce(phone_verified, false));
  end if;

  return new;
end;
$$;

revoke execute on function public.sync_phone_verification() from public, anon, authenticated;

drop trigger if exists on_auth_phone_confirmed on auth.users;
create trigger on_auth_phone_confirmed
after update of phone, phone_confirmed_at on auth.users
for each row execute function public.sync_phone_verification();
