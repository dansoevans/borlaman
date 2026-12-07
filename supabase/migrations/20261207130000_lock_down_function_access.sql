-- Security advisor clean-up.
-- 1. Trigger functions are only ever run by their triggers, which don't need
--    EXECUTE at fire time. Revoke it so they can't be called via /rest/v1/rpc.
-- 2. Pin search_path on functions that didn't set one, so a caller can't make
--    them resolve objects from another schema.

revoke execute on function
  public.apply_request_pricing(),
  public.enforce_slot_capacity(),
  public.guard_business_columns(),
  public.guard_collector_columns(),
  public.guard_profile_columns(),
  public.guard_request_columns(),
  public.handle_new_user(),
  public.notify_request_events(),
  public.refresh_collector_rating(),
  public.send_push_for_notification(),
  public.set_collector_location_point(),
  public.set_request_pickup_location(),
  public.set_updated_at(),
  public.validate_request_status_transition()
from public, anon, authenticated;

alter function public.apply_request_pricing() set search_path = public, extensions;
alter function public.guard_business_columns() set search_path = public, extensions;
alter function public.guard_collector_columns() set search_path = public, extensions;
alter function public.guard_profile_columns() set search_path = public, extensions;
alter function public.guard_request_columns() set search_path = public, extensions;
alter function public.is_trusted_db_caller() set search_path = public, extensions;
alter function public.set_collector_location_point() set search_path = public, extensions;
alter function public.set_request_pickup_location() set search_path = public, extensions;
alter function public.set_updated_at() set search_path = public, extensions;
alter function public.validate_request_status_transition() set search_path = public, extensions;
