# Borlaman

Borlaman is a waste-management marketplace connecting residents, collectors, and business administrators.

This repository follows `PRD_TrashApp_v3.md` and is scaffolded as a Turborepo monorepo:

- `apps/client`: Expo app for residents
- `apps/collector`: Expo app for collection drivers
- `apps/admin`: Next.js admin dashboard
- `packages/shared`: shared schemas, types, constants, Supabase clients, and services
- `packages/ui`: shared React Native UI primitives
- `packages/config`: shared TypeScript and lint configuration
- `supabase`: migrations and Edge Functions

## Phase Status

- Phase 1 foundation and auth: scaffolded with Supabase services, profile lifecycle migration, app auth screens, UI atoms, and admin login shell.
- Phase 2 request lifecycle: request table, RLS, status transition guard, client scheduling/history/detail, and collector feed/detail actions are implemented.
- Phase 3 maps and tracking: collector location log, realtime location policies, route optimization Edge Function, native map component, and client/collector tracking screens are implemented.
- Phase 4 payments, ratings, notifications, and chat: database tables/RLS, Paystack initialization/webhook functions, shared services, mobile checkout link, rating, chat, and notification center screens are implemented.
- Phases 5-6: admin expansion, testing, hardening, observability, and launch workflows remain.

## Getting Started

Install pnpm, then run:

```bash
pnpm install
pnpm typecheck
pnpm dev
```

Apply the Phase 1 database foundation:

```bash
supabase db push
```

Set values from `.env.example` before running against a live Supabase project.

## Access rules, pricing and notifications

The `20261206*` migrations change how the database behaves. After `supabase db push`:

- **Collectors must be verified** before they can see or claim requests (those rows hold residents' addresses and phone numbers). Until the admin screens exist, verify them in the SQL editor: `update collectors set is_verified = true where user_id = '<auth user id>';`. Existing collectors start unverified.
- **Only the server or an admin can change** a profile's role, business, phone verification or active flag; a collector's verification, per-kg rate, rating and earnings; and a business's slug, commission or active flag. Make the first admin in the SQL editor: `update profiles set role = 'business_admin' where id = '<auth user id>';`.
- **Prices come from the database.** The estimate uses `businesses.pricing_config` (bin size); the final price is weight × the collector's `per_kg_rate`. Values sent by the apps are ignored.
- **Each time slot takes `businesses.slot_capacity` pickups** (default 5). Change it with `update businesses set slot_capacity = 8 where slug = 'borlaman';`.
- **Status changes create notifications** for the resident and collector, and each notification is pushed to the recipient's device through Expo using `pg_net`. The apps register the device on sign-in; set `EXPO_PUBLIC_PROJECT_ID` to the EAS project id. Android needs FCM credentials uploaded to EAS. If the Expo project enforces push security, add the access token to Vault as `expo_access_token`.
- **Deploy the Paystack webhook with `supabase functions deploy paystack-webhook`** so the `verify_jwt = false` setting in `supabase/config.toml` applies; the function checks Paystack's signature and the amount instead.
