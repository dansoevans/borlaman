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
