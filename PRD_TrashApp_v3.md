# TrashApp v3.0 — Product Requirements Document

**Complete rebuild specification for AI-driven development**

> **Project**: TrashApp — A waste-management marketplace connecting residents to waste-collection businesses and their collectors.
> **Date**: July 2026
> **Status**: Draft — awaiting review

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Technology Stack](#2-technology-stack)
3. [System Architecture](#3-system-architecture)
4. [Database Schema (Supabase/PostgreSQL)](#4-database-schema)
5. [Phase 1 — Foundation & Auth](#phase-1--foundation--auth)
6. [Phase 2 — Request Lifecycle](#phase-2--request-lifecycle)
7. [Phase 3 — Real-Time Maps, Routes & Collector Tracking](#phase-3--real-time-maps-routes--collector-tracking)
8. [Phase 4 — Payments, Ratings & Notifications](#phase-4--payments-ratings--notifications)
9. [Phase 5 — Admin Dashboard](#phase-5--admin-dashboard)
10. [Phase 6 — Polish, Testing & Launch](#phase-6--polish-testing--launch)
11. [Design System](#design-system)
12. [Non-Functional Requirements](#non-functional-requirements)
13. [Appendices](#appendices)

---

## 1. Executive Summary

### What Is TrashApp?

TrashApp is a **three-sided waste-management platform**:

| Actor | Description |
|---|---|
| **Client (Resident)** | Requests waste pickup, tracks collector in real-time, pays for service |
| **Collector (Driver)** | Discovers & accepts requests, navigates optimized routes, records pickups |
| **Admin (Business)** | Manages collectors, monitors requests, views analytics, configures pricing |

### Why Rebuild?

The current codebase (Expo + Firebase) has grown organically and suffers from:

- **No embedded live maps** — route preview is a placeholder, no real-time collector tracking
- **No admin panel** — the `admin-side/` directory is empty
- **Coupled client logic** — Firestore rules allow overly broad writes; business logic lives in the client
- **No payment flow on mobile** — Paystack is server-only; no in-app checkout
- **No ratings/reviews** — the schema exists in the rebuild doc but was never implemented
- **Test coverage ≈ 0%** — no test files exist anywhere in the monorepo

### What's New in v3?

| Feature | v2 (Current) | v3 (Target) |
|---|---|---|
| **Live collector tracking** | ❌ Placeholder | ✅ Real-time GPS on map |
| **Optimized route planning** | ❌ Haversine only | ✅ Google Directions API polylines |
| **In-app payments** | ❌ Server redirect | ✅ Embedded Paystack checkout |
| **Admin dashboard** | ❌ Empty | ✅ Full Next.js admin panel |
| **Real-time updates** | 🟡 Firestore onSnapshot | ✅ Supabase Realtime (Postgres Changes + Presence) |
| **Push notifications** | 🟡 Expo only | ✅ Supabase Edge Functions + Expo Push + Web Push |
| **Ratings & reviews** | ❌ | ✅ Star ratings + text reviews |
| **In-app chat** | ❌ | ✅ Real-time messaging (client ↔ collector) |
| **Dark mode** | ✅ | ✅ Preserved with new design system |
| **Accessibility** | 🟡 Partial | ✅ WCAG 2.1 AA |
| **Testing** | ❌ | ✅ Unit, Integration, E2E |

---

## 2. Technology Stack

### Mobile Apps (Client + Collector)

| Layer | Technology | Rationale |
|---|---|---|
| **Framework** | React Native + Expo SDK 53+ | Cross-platform, OTA updates, managed build |
| **Routing** | Expo Router v4+ | File-based, deep linking, native nav |
| **State** | Zustand + React Query (TanStack) | Lightweight global state + server-state caching |
| **Forms** | React Hook Form + Zod | Type-safe validation, minimal re-renders |
| **Maps** | `react-native-maps` + Google Directions API | Embedded maps, polyline routes, live markers |
| **Styling** | NativeWind v4 (Tailwind CSS) | Utility-first, dark mode, consistent tokens |
| **Animations** | `react-native-reanimated` v3 | 60fps micro-interactions, shared transitions |
| **Notifications** | Expo Notifications + Supabase Edge Functions | Cross-platform push |
| **Secure Storage** | `expo-secure-store` | Token persistence |

### Admin Dashboard (Web)

| Layer | Technology | Rationale |
|---|---|---|
| **Framework** | Next.js 15 (App Router) | SSR, API routes, React Server Components |
| **UI Components** | shadcn/ui + Radix Primitives | Accessible, composable, themeable |
| **Styling** | Tailwind CSS v4 | Same design tokens as mobile |
| **Charts** | Recharts | Composable, responsive charts |
| **Maps** | `@vis.gl/react-google-maps` | Google Maps for admin overview |
| **Tables** | TanStack Table v8 | Sorting, filtering, pagination |
| **Auth** | Supabase Auth (SSR) | Server-side session handling |

### Backend

| Layer | Technology | Rationale |
|---|---|---|
| **Database** | Supabase (PostgreSQL 15) | SQL, Row-Level Security, real-time, full-text search |
| **Auth** | Supabase Auth | Email/password, phone OTP, OAuth (Google, Apple) |
| **Real-Time** | Supabase Realtime | Postgres Changes, Broadcast, Presence channels |
| **Serverless** | Supabase Edge Functions (Deno) | Webhook handlers, push notifications, route optimization |
| **Storage** | Supabase Storage | Profile photos, pickup photos, documents |
| **Secrets** | Supabase Vault | Paystack keys, Google API keys |
| **Payments** | Paystack API | Mobile money (GHS), card payments |

### DevOps

| Layer | Technology |
|---|---|
| **Monorepo** | Turborepo + pnpm workspaces |
| **CI/CD** | GitHub Actions |
| **Testing** | Vitest (unit), Playwright (E2E web), Maestro (E2E mobile) |
| **Linting** | ESLint + Prettier + TypeScript strict mode |
| **Error Tracking** | Sentry |
| **Analytics** | PostHog (self-hosted or cloud) |

---

## 3. System Architecture

```mermaid
graph TB
    subgraph "Mobile Apps (Expo)"
        CA["Client App"]
        CO["Collector App"]
    end

    subgraph "Web"
        AD["Admin Dashboard (Next.js)"]
    end

    subgraph "Supabase"
        AUTH["Auth"]
        DB["PostgreSQL"]
        RT["Realtime"]
        EDGE["Edge Functions"]
        STORE["Storage"]
    end

    subgraph "External"
        PS["Paystack"]
        GM["Google Maps / Directions API"]
        EXPO["Expo Push Service"]
    end

    CA --> AUTH
    CO --> AUTH
    AD --> AUTH

    CA --> DB
    CO --> DB
    AD --> DB

    CA --> RT
    CO --> RT

    CA --> STORE
    CO --> STORE

    EDGE --> PS
    EDGE --> EXPO
    EDGE --> GM

    DB -->|"Triggers"| EDGE
    RT -->|"Presence"| CO
```

### Monorepo Structure

```
trashapp-v3/
├── apps/
│   ├── client/                  # Expo app — Client (Resident)
│   │   ├── app/                 # Expo Router file-based routes
│   │   ├── components/          # Client-specific components
│   │   ├── hooks/               # Client-specific hooks
│   │   └── package.json
│   ├── collector/               # Expo app — Collector (Driver)
│   │   ├── app/
│   │   ├── components/
│   │   ├── hooks/
│   │   └── package.json
│   └── admin/                   # Next.js 15 — Admin Dashboard
│       ├── app/                 # App Router
│       ├── components/
│       └── package.json
├── packages/
│   ├── shared/                  # Shared across ALL apps
│   │   ├── types/               # TypeScript interfaces & Zod schemas
│   │   ├── constants/           # Enums, status maps, waste types
│   │   ├── utils/               # Pure utility functions
│   │   ├── supabase/            # Supabase client factory + typed queries
│   │   └── package.json
│   ├── ui/                      # Shared UI components (RN + Web via NativeWind)
│   │   ├── atoms/               # Button, Input, Badge, Avatar
│   │   ├── molecules/           # FormField, StatusChip, RequestCard
│   │   ├── organisms/           # RequestList, NotificationFeed
│   │   └── package.json
│   └── config/                  # ESLint, TypeScript, Tailwind configs
│       └── package.json
├── supabase/
│   ├── migrations/              # SQL migrations (schema)
│   ├── functions/               # Edge Functions (Deno)
│   │   ├── push-notification/
│   │   ├── paystack-webhook/
│   │   ├── optimize-route/
│   │   └── scheduled-reminders/
│   ├── seed.sql                 # Dev seed data
│   └── config.toml
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

---

## 4. Database Schema

> [!IMPORTANT]
> All tables use Supabase Row-Level Security (RLS). Every table has `created_at` and `updated_at` timestamps with defaults. UUIDs are used for all primary keys.

### 4.1 Core Tables

```sql
-- ══════════════════════════════════════════════════════════════
-- PROFILES (extends Supabase auth.users)
-- ══════════════════════════════════════════════════════════════
CREATE TABLE public.profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role          TEXT NOT NULL CHECK (role IN ('client', 'collector', 'business_admin', 'super_admin')),
  business_id   UUID REFERENCES public.businesses(id),
  full_name     TEXT NOT NULL,
  phone         TEXT,
  phone_verified BOOLEAN DEFAULT FALSE,
  avatar_url    TEXT,
  address       JSONB,            -- { street, city, region, postal_code, lat, lng }
  push_token    TEXT,
  notification_prefs JSONB DEFAULT '{"status_updates": true, "promotions": true, "quiet_hours": null}'::jsonb,
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- ══════════════════════════════════════════════════════════════
-- BUSINESSES
-- ══════════════════════════════════════════════════════════════
CREATE TABLE public.businesses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  slug            TEXT UNIQUE NOT NULL,
  logo_url        TEXT,
  contact_email   TEXT,
  contact_phone   TEXT,
  address         JSONB,
  commission_rate NUMERIC(5,2) DEFAULT 10.00,    -- platform fee %
  currency        TEXT DEFAULT 'GHS',
  service_areas   TEXT[] DEFAULT '{}',
  pricing_config  JSONB DEFAULT '{}'::jsonb,      -- per-kg rates, bin sizes, etc.
  is_active       BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

-- ══════════════════════════════════════════════════════════════
-- COLLECTORS (extends profile for collector-specific data)
-- ══════════════════════════════════════════════════════════════
CREATE TABLE public.collectors (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_id     UUID NOT NULL REFERENCES public.businesses(id),
  license_number  TEXT,
  vehicle_info    JSONB,           -- { make, model, license_plate, capacity_kg }
  service_areas   TEXT[] DEFAULT '{}',
  availability    JSONB DEFAULT '[]'::jsonb,  -- [{ day_of_week, start_time, end_time }]
  status          TEXT DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'on_job')),
  current_location JSONB,          -- { lat, lng, updated_at } — written by mobile
  per_kg_rate     NUMERIC(10,2),
  currency        TEXT DEFAULT 'GHS',
  -- Performance metrics (denormalized, updated by triggers)
  total_completed INTEGER DEFAULT 0,
  total_earnings  NUMERIC(12,2) DEFAULT 0,
  avg_rating      NUMERIC(3,2) DEFAULT 0,
  acceptance_rate NUMERIC(5,2) DEFAULT 0,
  is_verified     BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

-- ══════════════════════════════════════════════════════════════
-- REQUESTS (core entity)
-- ══════════════════════════════════════════════════════════════
CREATE TABLE public.requests (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id      UUID NOT NULL REFERENCES public.businesses(id),
  client_id        UUID NOT NULL REFERENCES public.profiles(id),
  collector_id     UUID REFERENCES public.collectors(id),
  
  -- Request details
  waste_types      TEXT[] NOT NULL,             -- ['Household', 'Plastic', ...]
  bin_size         TEXT,                        -- 'small' | 'medium' | 'large'
  estimated_price  NUMERIC(10,2),
  final_price      NUMERIC(10,2),
  currency         TEXT DEFAULT 'GHS',

  -- Location
  pickup_address   TEXT NOT NULL,
  pickup_location  GEOGRAPHY(POINT, 4326),     -- PostGIS for geo queries
  pickup_lat       NUMERIC(10,7),
  pickup_lng       NUMERIC(10,7),

  -- Scheduling
  scheduled_date   DATE NOT NULL,
  scheduled_time   TEXT NOT NULL,               -- "10:00 AM"
  
  -- Status
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN (
                     'pending', 'assigned', 'accepted', 'on_the_way',
                     'arrived', 'picked_up', 'awaiting_payment', 'completed', 'cancelled'
                   )),
  
  -- Pickup details (filled by collector)
  weight_kg        NUMERIC(10,2),
  per_kg_rate      NUMERIC(10,2),
  pickup_photos    TEXT[] DEFAULT '{}',
  
  -- Notes
  client_notes     TEXT,
  collector_notes  JSONB DEFAULT '[]'::jsonb,   -- [{ note, collector_name, created_at }]
  
  -- Cancellation
  cancelled_by     UUID REFERENCES public.profiles(id),
  cancel_reason    TEXT,
  cancelled_at     TIMESTAMPTZ,

  -- Assignment
  assigned_at      TIMESTAMPTZ,
  picked_up_at     TIMESTAMPTZ,
  completed_at     TIMESTAMPTZ,
  
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

-- PostGIS index for proximity queries
CREATE INDEX idx_requests_location ON public.requests USING GIST (pickup_location);
CREATE INDEX idx_requests_status ON public.requests (status);
CREATE INDEX idx_requests_client ON public.requests (client_id, status, created_at DESC);
CREATE INDEX idx_requests_collector ON public.requests (collector_id, status, created_at DESC);
CREATE INDEX idx_requests_schedule ON public.requests (scheduled_date, scheduled_time);

-- ══════════════════════════════════════════════════════════════
-- NOTIFICATIONS
-- ══════════════════════════════════════════════════════════════
CREATE TABLE public.notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('status_update', 'new_request', 'payment', 'system', 'chat', 'reminder')),
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  data        JSONB DEFAULT '{}'::jsonb,
  is_read     BOOLEAN DEFAULT FALSE,
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_notifications_user ON public.notifications (user_id, is_read, created_at DESC);

-- ══════════════════════════════════════════════════════════════
-- TRANSACTIONS (payments)
-- ══════════════════════════════════════════════════════════════
CREATE TABLE public.transactions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id          UUID NOT NULL REFERENCES public.requests(id),
  business_id         UUID NOT NULL REFERENCES public.businesses(id),
  client_id           UUID NOT NULL REFERENCES public.profiles(id),
  collector_id        UUID REFERENCES public.collectors(id),
  amount              NUMERIC(10,2) NOT NULL,
  platform_commission NUMERIC(10,2) NOT NULL,
  business_share      NUMERIC(10,2) NOT NULL,
  currency            TEXT DEFAULT 'GHS',
  payment_provider    TEXT DEFAULT 'paystack',
  payment_method      TEXT,                     -- 'momo', 'card', 'bank_transfer'
  payment_status      TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'processing', 'paid', 'failed', 'refunded')),
  provider_reference  TEXT UNIQUE,
  provider_data       JSONB DEFAULT '{}'::jsonb,
  created_at          TIMESTAMPTZ DEFAULT now(),
  updated_at          TIMESTAMPTZ DEFAULT now()
);

-- ══════════════════════════════════════════════════════════════
-- RATINGS
-- ══════════════════════════════════════════════════════════════
CREATE TABLE public.ratings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id    UUID NOT NULL REFERENCES public.requests(id),
  from_user_id  UUID NOT NULL REFERENCES public.profiles(id),
  to_collector_id UUID NOT NULL REFERENCES public.collectors(id),
  rating        SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review        TEXT,
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE UNIQUE INDEX idx_ratings_unique ON public.ratings (request_id, from_user_id);

-- ══════════════════════════════════════════════════════════════
-- CHAT MESSAGES
-- ══════════════════════════════════════════════════════════════
CREATE TABLE public.messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id  UUID NOT NULL REFERENCES public.requests(id),
  sender_id   UUID NOT NULL REFERENCES public.profiles(id),
  content     TEXT NOT NULL,
  is_read     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_messages_request ON public.messages (request_id, created_at);

-- ══════════════════════════════════════════════════════════════
-- COLLECTOR LOCATION LOG (for route replay & analytics)
-- ══════════════════════════════════════════════════════════════
CREATE TABLE public.collector_locations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collector_id  UUID NOT NULL REFERENCES public.collectors(id),
  request_id    UUID REFERENCES public.requests(id),
  location      GEOGRAPHY(POINT, 4326) NOT NULL,
  lat           NUMERIC(10,7) NOT NULL,
  lng           NUMERIC(10,7) NOT NULL,
  heading       NUMERIC(5,1),
  speed         NUMERIC(5,1),
  recorded_at   TIMESTAMPTZ DEFAULT now()
);

-- Partition by month for performance (optional in phase 6)
CREATE INDEX idx_collector_locations ON public.collector_locations (collector_id, recorded_at DESC);

-- ══════════════════════════════════════════════════════════════
-- AUDIT LOG
-- ══════════════════════════════════════════════════════════════
CREATE TABLE public.audit_log (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id      UUID REFERENCES public.profiles(id),
  action        TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id   UUID,
  details       JSONB DEFAULT '{}'::jsonb,
  ip_address    INET,
  created_at    TIMESTAMPTZ DEFAULT now()
);
```

### 4.2 Row-Level Security (RLS) Summary

| Table | Read | Write |
|---|---|---|
| `profiles` | Own profile OR super_admin | Own profile only |
| `businesses` | All authenticated | business_admin of that business OR super_admin |
| `collectors` | Same business members OR own profile | Own profile OR business_admin |
| `requests` | Client (own) · Collector (assigned/pending in area) · business_admin | Create: clients · Update: assigned collector, business_admin |
| `notifications` | Own only | Server-side via Edge Functions (service_role) |
| `transactions` | Own OR business_admin | Server-side only |
| `ratings` | Public (read) | Creator only, once per request |
| `messages` | Participants of the request only | Participants only |
| `collector_locations` | Collector (own) · Client (if request active) | Collector (own) |

---

## Phase 1 — Foundation & Auth

**Goal**: Monorepo scaffold, Supabase project, auth flows, design system, profile management.

**Duration**: ~2 weeks

### 1.1 Tasks

- [ ] **Monorepo setup**: Turborepo + pnpm workspaces with `apps/client`, `apps/collector`, `apps/admin`, `packages/shared`, `packages/ui`, `packages/config`
- [ ] **Supabase project**: Create project, enable PostGIS, configure auth providers (email, phone OTP, Google, Apple)
- [ ] **Database migrations**: Run Phase 1 tables: `profiles`, `businesses` (seed one business)
- [ ] **Auth service** (`packages/shared/supabase/auth.ts`):
  - `signUp(email, password, role, fullName)`
  - `signIn(email, password)`
  - `signInWithPhone(phone)` → OTP verification
  - `signInWithGoogle()` / `signInWithApple()`
  - `resetPassword(email)`
  - `signOut()`
  - `onAuthStateChange(callback)`
- [ ] **Profile service** (`packages/shared/supabase/profiles.ts`):
  - `getProfile(userId)`
  - `updateProfile(userId, data)`
  - `uploadAvatar(userId, file)` → Supabase Storage
- [ ] **Database trigger**: On `auth.users` insert → auto-create `profiles` row with role from metadata
- [ ] **Design system** (`packages/ui/`):
  - Design tokens: colors, typography (Inter/Work Sans via Google Fonts), spacing, radius, shadows
  - Atoms: `Button`, `Input`, `Badge`, `Avatar`, `Icon`, `Skeleton`, `StatusChip`
  - Dark mode support via NativeWind `dark:` variants
- [ ] **Auth screens** (both Client & Collector apps):
  - `(auth)/login` — email/password + social login buttons
  - `(auth)/signup` — registration with role selection
  - `(auth)/phone-verify` — OTP input
  - `(auth)/forgot-password` — email input → magic link
  - `(auth)/profile-completion` — name, phone, address (with location picker)
- [ ] **Root layout** (both apps):
  - Auth state listener → redirect to `(auth)` or `(tabs)`
  - Theme provider (dark/light)
  - Error boundary
  - Splash screen

### 1.2 Auth Screen Specifications

#### Login Screen
```
┌─────────────────────────────────┐
│        [App Logo]               │
│    Welcome Back 👋              │
│    Sign in to continue          │
│                                 │
│  ┌───────────────────────────┐  │
│  │ Email                     │  │
│  └───────────────────────────┘  │
│  ┌───────────────────────────┐  │
│  │ Password            [👁]  │  │
│  └───────────────────────────┘  │
│            Forgot Password? →   │
│                                 │
│  ┌───────────────────────────┐  │
│  │     Sign In (gradient)    │  │
│  └───────────────────────────┘  │
│                                 │
│  ─────── or continue with ───── │
│                                 │
│  [Google]  [Apple]  [Phone]     │
│                                 │
│  Don't have an account? Sign Up │
└─────────────────────────────────┘
```

### 1.3 Acceptance Criteria

- [ ] User can sign up with email/password → auto-creates profile with `role: 'client'`
- [ ] Collector sign up sets `role: 'collector'` and creates `collectors` row
- [ ] Social login (Google/Apple) works on iOS + Android
- [ ] Phone OTP verification works
- [ ] Password reset email is received within 30 seconds
- [ ] Profile photo upload to Supabase Storage works
- [ ] Dark mode toggle persists across sessions
- [ ] All auth screens pass WCAG 2.1 AA color contrast
- [ ] RLS prevents users from reading other users' profiles

### 1.4 Edge Functions (Phase 1)

```typescript
// supabase/functions/on-user-created/index.ts
// Triggered by database webhook on profiles insert
// - Sends welcome push notification
// - Logs audit event
```

---

## Phase 2 — Request Lifecycle

**Goal**: Full request creation → assignment → pickup → completion flow.

**Duration**: ~3 weeks

### 2.1 Tasks

- [ ] **Database migrations**: `requests` table + indexes
- [ ] **Request service** (`packages/shared/supabase/requests.ts`):
  - `createRequest(data)` — validates slot availability, calculates estimated price
  - `getClientRequests(clientId, filters?)` — with pagination
  - `getRequestById(id)`
  - `getPendingRequests(businessId, serviceArea?)` — for collector feed
  - `getBookedSlots(date)` — returns booked times
  - `updateRequestStatus(requestId, status, actorId)` — validates transitions
  - `cancelRequest(requestId, reason, cancelledBy)`
  - `rescheduleRequest(requestId, newDate, newTime)`
  - `assignCollector(requestId, collectorId)`
  - `recordPickupDetails(requestId, weightKg, photos[])`
- [ ] **Status state machine** (enforced in RLS + service layer):

```mermaid
stateDiagram-v2
    [*] --> pending: Client creates
    pending --> assigned: Collector accepts
    pending --> cancelled: Client/Admin cancels
    assigned --> accepted: Collector confirms
    assigned --> cancelled: Collector/Client cancels
    accepted --> on_the_way: Collector departs
    on_the_way --> arrived: Collector arrives
    arrived --> picked_up: Collector records pickup
    picked_up --> awaiting_payment: System calculates price
    awaiting_payment --> completed: Payment confirmed
    completed --> [*]
    cancelled --> [*]
```

### 2.2 Client App — Request Creation Flow

**Multi-step form** (4 steps with progress bar):

#### Step 1: Waste Type & Bin Size
```
┌─────────────────────────────────┐
│  ← Schedule Pickup              │
│  ████████░░░░ 2/6 completed     │
│                                 │
│  📍 Pickup Address              │
│  ┌─────────────────────── [📍]┐ │
│  │ 123 Main St, Accra       │ │ │
│  └───────────────────────────┘ │
│                                 │
│  📞 Contact Phone               │
│  ┌───────────────────────────┐  │
│  │ +233 XX XXX XXXX          │  │
│  └───────────────────────────┘  │
│                                 │
│  🗑️ Waste Type (select all)     │
│  ┌────┐ ┌────┐ ┌────┐          │
│  │ 🏠 │ │ 🥤 │ │ 🌿 │          │
│  │Home │ │Plst│ │Org │          │
│  └────┘ └────┘ └────┘          │
│  ┌────┐ ┌────┐ ┌────┐          │
│  │ 📄 │ │ 💻 │ │ ⚠️ │           │
│  │Papr│ │Elec│ │Haz │          │
│  └────┘ └────┘ └────┘          │
│                                 │
│  📦 Bin Size                    │
│  ┌─────┐ ┌─────┐ ┌─────┐      │
│  │Small│ │ Med │ │Large│       │
│  │20L  │ │ 60L │ │120L │       │
│  │GH₵15│ │GH₵30│ │GH₵50│      │
│  └─────┘ └─────┘ └─────┘      │
│                                 │
│  💰 Estimated: GH₵ 30.00       │
│     60L · Final by actual weight│
└─────────────────────────────────┘
```

#### Step 2: Date & Time
- Calendar picker (min date = today)
- Time slot grid (8 AM – 4 PM, 1-hour intervals)
- Grayed-out booked/past slots
- Info banner: "Only times 2+ hours from now"

#### Step 3: Notes & Photos (Optional)
- Multiline text input (500 char max)
- Photo upload (max 3 images)

#### Step 4: Review & Submit
- Summary card with all details
- Estimated price breakdown
- Submit button with loading state
- Success → confetti animation → redirect to request detail

### 2.3 Client App — Request Management

#### Home Screen (Dashboard)
- Greeting header with avatar
- Notification bell with unread badge
- Hero CTA: "Schedule Pickup"
- Stats row: Active | Completed | Total
- Next pickup card with date box + status chip
- Quick actions grid: History, Track, Addresses, Support
- Upcoming pickups list

#### History Screen
- Tab bar: All | Active | Completed | Cancelled
- Request cards with: date, time, waste type, status chip, address (truncated)
- Pull-to-refresh
- Empty state with illustration

#### Request Detail Screen
- Status timeline (vertical stepper with timestamps)
- Request info cards: waste type, bin size, address, notes
- Collector info card (when assigned): name, avatar, rating, phone → call/message
- **Live map** (when status = `on_the_way` | `arrived`): collector's real-time location
- Cancel button (when cancellable)
- Rate & Review (when completed)

### 2.4 Collector App — Request Discovery & Management

#### Dashboard Screen
- Status toggle: Online / Offline (broadcasts presence)
- Stats cards: Today's Pickups | Earnings | Rating
- Active request card (if any) → quick navigate
- Quick action: "View Available Requests"

#### Request Feed Screen
- Filterable list: waste type, distance, time
- Request cards with:
  - Distance badge (from current location)
  - Waste type icons
  - Estimated price
  - Scheduled time
  - "Accept" button (primary CTA)
- Pull-to-refresh
- Empty state: "No requests in your area"

#### Request Detail Screen (Collector)
- Status gradient header
- Quick action row: Call | Message | Navigate
- Customer info: name, phone, email
- Pickup details: date, time, waste type, address, notes
- **Route map**: embedded Google Maps with polyline from collector → pickup address
- "Open in Maps" link
- Action buttons (context-dependent):
  - `pending` → "Accept Pickup"
  - `assigned/accepted` → "Start Navigation" / "I've Arrived"
  - `arrived` → "Start Pickup"
  - `picked_up` → "Record Details" (weight input + photo upload + price calc)
  - Any cancellable → "Cancel Pickup" (with reason modal)
- Collector notes section (add/view)

### 2.5 Real-Time Updates (Supabase Realtime)

```typescript
// Subscribe to request status changes
const channel = supabase
  .channel(`request:${requestId}`)
  .on('postgres_changes', {
    event: 'UPDATE',
    schema: 'public',
    table: 'requests',
    filter: `id=eq.${requestId}`,
  }, (payload) => {
    // Update local state with new status
    setRequest(payload.new);
  })
  .subscribe();
```

### 2.6 Acceptance Criteria

- [ ] Client can create a request through 4-step form
- [ ] Slot double-booking is prevented (DB constraint + service check)
- [ ] Collector feed shows only `pending` requests in their service area
- [ ] Collector can accept → status transitions to `assigned`
- [ ] Race condition: two collectors accept simultaneously → only one succeeds (transaction)
- [ ] Real-time status updates appear on client's request detail within 500ms
- [ ] Request cancellation with reason works for both client and collector
- [ ] Status transitions are validated server-side (can't skip steps)
- [ ] History screen loads with pagination (20 per page)

---

## Phase 3 — Real-Time Maps, Routes & Collector Tracking

**Goal**: Live embedded maps, collector GPS tracking, route polylines, ETAs.

**Duration**: ~2 weeks

### 3.1 Tasks

- [ ] **Database migrations**: `collector_locations` table
- [ ] **Google Maps / Directions API integration**:
  - `getDirections(origin, destination)` → polyline + duration + distance
  - `geocode(address)` → lat/lng
  - `reverseGeocode(lat, lng)` → address
- [ ] **Collector location tracking** (Collector app):
  - Foreground location updates every 10s when on a job (`on_the_way`, `arrived`)
  - Write to `collectors.current_location` (JSONB) + `collector_locations` (log)
  - Use `expo-location` with `startLocationUpdatesAsync` for background tracking
  - Broadcast via Supabase Realtime Presence channel
- [ ] **Client-side map** (Client app):
  - Show embedded `react-native-maps` MapView on request detail
  - When status = `on_the_way` or `arrived`:
    - Subscribe to Supabase Realtime channel for collector location
    - Show animated marker for collector with car icon
    - Draw polyline route (from Google Directions)
    - Show ETA badge
  - Pickup address marker with custom pin
- [ ] **Collector-side map** (Collector app):
  - Embedded MapView on request detail
  - Show route polyline from current location to pickup
  - Turn-by-turn preview (optional: link to Google Maps for full nav)
  - Distance + ETA info card
- [ ] **Edge Function: optimize-route** (future: multi-stop):
  - Input: collector location + list of pickup locations
  - Output: ordered waypoints via Google Directions API (Waypoint Optimization)
  - For Phase 3: single-destination only

### 3.2 Live Tracking Architecture

```mermaid
sequenceDiagram
    participant Collector as Collector App
    participant Supabase as Supabase Realtime
    participant Client as Client App

    Collector->>Supabase: UPDATE collectors SET current_location = {...}
    Collector->>Supabase: channel.track({ lat, lng, heading, speed })
    Supabase-->>Client: Presence update (lat, lng, heading)
    Client->>Client: Animate marker to new position
    Client->>Client: Update ETA badge
```

### 3.3 Map Component Specification

```typescript
// packages/ui/organisms/LiveTrackingMap.tsx
interface LiveTrackingMapProps {
  pickupLocation: { lat: number; lng: number; address: string };
  collectorLocation?: { lat: number; lng: number; heading?: number };
  routePolyline?: string; // encoded polyline from Directions API
  eta?: string;           // "12 min"
  status: RequestStatus;
  height?: number;
}
```

**Rendering rules**:
- `pending/assigned`: Show pickup pin only, static map
- `accepted`: Show pickup pin + collector pin (last known)
- `on_the_way`: Animated collector marker + polyline + ETA badge
- `arrived`: Collector pin at pickup location, pulse animation, "Collector has arrived" banner
- `picked_up/completed`: Static map, route grayed out

### 3.4 Acceptance Criteria

- [ ] Embedded Google Maps renders on iOS + Android (no placeholder!)
- [ ] Collector location updates every 10 seconds during active job
- [ ] Client sees collector's live location with < 2s latency
- [ ] Polyline route is drawn correctly between collector and pickup
- [ ] ETA updates dynamically as collector moves
- [ ] "Open in Maps" button opens Google Maps / Apple Maps with destination
- [ ] Map markers have custom icons (car for collector, pin for pickup)
- [ ] Location tracking stops when job is completed/cancelled
- [ ] Battery optimization: tracking pauses when collector goes offline

---

## Phase 4 — Payments, Ratings & Notifications

**Goal**: In-app Paystack checkout, star ratings, push notifications, in-app chat.

**Duration**: ~3 weeks

### 4.1 Payments

#### Flow

```mermaid
sequenceDiagram
    participant Client as Client App
    participant Edge as Edge Function
    participant PS as Paystack API
    participant DB as Supabase DB

    Note over Client: Collector records pickup (weight = 5kg)
    DB-->>Client: Status → awaiting_payment
    Client->>Edge: POST /create-payment { requestId }
    Edge->>DB: Read request, calculate final price
    Edge->>PS: Initialize transaction
    PS-->>Edge: { authorization_url, reference }
    Edge->>DB: INSERT INTO transactions
    Edge-->>Client: { checkout_url, reference }
    Client->>Client: Open Paystack WebView
    Client->>PS: Complete payment
    PS->>Edge: Webhook: charge.success
    Edge->>DB: UPDATE transactions SET paid
    Edge->>DB: UPDATE requests SET completed
    Edge-->>Client: Push notification: "Payment confirmed!"
```

#### Tasks

- [ ] **Edge Function: create-payment**
  - Validates request status = `awaiting_payment`
  - Calculates: `final_price = weight_kg × per_kg_rate`
  - Calculates commission: `platform_commission = final_price × business.commission_rate / 100`
  - Creates Paystack transaction
  - Inserts `transactions` row
  - Returns checkout URL
- [ ] **Edge Function: paystack-webhook**
  - Verifies HMAC signature
  - On `charge.success`: update transaction + request status
  - Send push notification to client + collector
- [ ] **Client app: Payment screen**
  - Shows price breakdown (weight, rate, subtotal, platform fee, total)
  - "Pay Now" button → opens Paystack WebView
  - Success → confetti → redirect to completed request
  - Failure → retry option
- [ ] **Payment methods**: Mobile Money (MTN, Vodafone, AirtelTigo), Card

### 4.2 Ratings & Reviews

#### Tasks

- [ ] **Database**: `ratings` table (already in schema above)
- [ ] **Rating service**:
  - `submitRating(requestId, fromUserId, toCollectorId, rating, review?)`
  - `getCollectorRatings(collectorId, page?)`
  - `getAverageRating(collectorId)` — or use denormalized `collectors.avg_rating`
- [ ] **DB Trigger**: On `ratings` insert → update `collectors.avg_rating` and `total_completed`
- [ ] **Client app: Rate screen** (shown after completion):
  - 5-star selector with labels (Terrible → Excellent)
  - Optional text review (200 chars)
  - "Submit" button
  - "Skip" option
- [ ] **Collector profile**: Show average rating + recent reviews

### 4.3 Push Notifications

#### Tasks

- [ ] **Edge Function: push-notification**
  - Reads `profiles.push_token`
  - Sends via Expo Push API (`https://exp.host/--/api/v2/push/send`)
  - Respects `notification_prefs.quiet_hours`
  - Logs notification to `notifications` table
- [ ] **Notification triggers** (via Supabase Database Webhooks):
  - Request created → notify collectors in area
  - Request accepted → notify client
  - Status changes → notify client
  - Payment confirmed → notify both
  - New chat message → notify recipient
- [ ] **Edge Function: scheduled-reminders** (Supabase Cron):
  - 24h before pickup → reminder to client
  - 1h before pickup → reminder to client + collector
- [ ] **In-app notification center** (both apps):
  - List with icons, timestamps, read/unread indicators
  - Swipe to mark read / delete
  - "Mark all as read" button
  - Deep link: tap notification → navigate to relevant screen
  - Badge count on tab icon

### 4.4 In-App Chat

#### Tasks

- [ ] **Database**: `messages` table (already in schema)
- [ ] **Real-time subscription**: Supabase Realtime on `messages` filtered by `request_id`
- [ ] **Chat screen** (`/request/[id]/chat`):
  - Message bubbles (sender = right/blue, receiver = left/gray)
  - Text input + send button
  - Typing indicator (via Presence)
  - Auto-scroll to bottom on new message
  - Timestamp grouping (Today, Yesterday, etc.)
- [ ] Available only when request status is `assigned` through `awaiting_payment`
- [ ] Notification on new message

### 4.5 Acceptance Criteria

- [ ] Paystack WebView opens and completes payment on iOS + Android
- [ ] Webhook correctly transitions request to `completed`
- [ ] Commission is calculated correctly (matches business config)
- [ ] Rating is persisted and updates collector's average
- [ ] Push notifications arrive within 5 seconds of trigger
- [ ] Quiet hours are respected
- [ ] Chat messages appear in real-time (< 500ms)
- [ ] Notification deep links navigate to correct screen
- [ ] Payment receipt is visible in history

---

## Phase 5 — Admin Dashboard

**Goal**: Full web-based admin panel for business owners.

**Duration**: ~2 weeks

### 5.1 Pages

| Route | Description |
|---|---|
| `/login` | Admin login (email/password only) |
| `/dashboard` | KPI overview: requests today, revenue, active collectors, avg rating |
| `/requests` | Data table: all requests with filters (status, date range, collector, waste type) |
| `/requests/[id]` | Request detail: timeline, map, payment info, chat log |
| `/collectors` | Collector list: name, status (online/offline), rating, completed count |
| `/collectors/[id]` | Collector detail: profile, stats, assigned requests, earnings chart |
| `/analytics` | Charts: requests/day, revenue/week, waste type breakdown, collector performance |
| `/transactions` | Payment history with export (CSV) |
| `/settings` | Business profile, pricing config, commission rate, service areas |

### 5.2 Dashboard KPIs

```
┌─────────────────────────────────────────────────────┐
│  TrashApp Admin                         [Business]  │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐           │
│  │  42  │  │ GH₵  │  │  8   │  │ 4.7  │           │
│  │Reqs  │  │12,450│  │Online│  │ ⭐   │            │
│  │Today │  │Month │  │Collrs│  │ Avg  │            │
│  └──────┘  └──────┘  └──────┘  └──────┘           │
│                                                     │
│  ┌─────────────────────────────────────┐            │
│  │  📊 Requests this Week (bar chart) │            │
│  │  ████ ██ ████ ██ ████ ██ ████      │            │
│  │  Mon  Tue Wed  Thu Fri  Sat Sun    │            │
│  └─────────────────────────────────────┘            │
│                                                     │
│  ┌──────────────────┐  ┌──────────────────┐        │
│  │ 🗺️ Live Map       │  │ 📋 Recent Reqs   │       │
│  │ [Collectors on   │  │ • Req #123 Pend  │        │
│  │  map with pins]  │  │ • Req #122 Done  │        │
│  │                  │  │ • Req #121 InPrg │        │
│  └──────────────────┘  └──────────────────┘        │
└─────────────────────────────────────────────────────┘
```

### 5.3 Admin Features

- **Live collector map**: Google Maps showing all online collectors' positions (Realtime)
- **Request management**: View, reassign, cancel any request
- **Collector management**: Approve/suspend, adjust pricing, view performance
- **Revenue analytics**: Line charts, breakdown by collector/waste type/time period
- **Export**: CSV download for requests and transactions
- **Settings**: Update business name, logo, commission rate, service areas, pricing tiers

### 5.4 Acceptance Criteria

- [ ] Admin can log in with `business_admin` or `super_admin` role
- [ ] Dashboard loads within 2 seconds with correct KPIs
- [ ] Request table supports sorting, filtering, and pagination (50/page)
- [ ] Live map shows real-time collector positions
- [ ] Revenue charts are accurate (cross-referenced with transactions table)
- [ ] CSV export generates correct data
- [ ] Responsive: works on desktop and tablet
- [ ] Server-side auth: no client-side token exposure

---

## Phase 6 — Polish, Testing & Launch

**Goal**: Production hardening, comprehensive testing, performance optimization, deployment.

**Duration**: ~2 weeks

### 6.1 Testing

#### Unit Tests (Vitest)
- [ ] All service layer functions (request, auth, payment, rating)
- [ ] Zod validation schemas
- [ ] Utility functions (price calculation, time formatting, distance)
- [ ] State management (Zustand stores)
- **Target**: 80%+ coverage

#### Integration Tests
- [ ] Supabase RLS policies (test as different roles)
- [ ] Edge Functions (webhook signature verification, payment flow)
- [ ] Real-time subscriptions (mock Supabase channels)

#### E2E Tests
- **Web (Playwright)**: Admin login → dashboard → request detail → export
- **Mobile (Maestro)**: Full request creation → acceptance → completion flow

### 6.2 Performance Optimization

- [ ] React Query caching with `staleTime` and `gcTime`
- [ ] Image optimization: compress before upload, use `expo-image` with caching
- [ ] List virtualization: `FlashList` for long lists
- [ ] Bundle analysis: tree-shake unused code
- [ ] Database: ensure all queries use indexes, add `EXPLAIN ANALYZE`
- [ ] Lazy load heavy screens (map, chat)
- [ ] Skeleton screens for all loading states

### 6.3 Accessibility (WCAG 2.1 AA)

- [ ] All interactive elements have accessible labels
- [ ] Color contrast ≥ 4.5:1 for text
- [ ] Touch targets ≥ 44×44pt
- [ ] Screen reader support (VoiceOver + TalkBack)
- [ ] Respect `prefers-reduced-motion`
- [ ] Keyboard navigation (web admin)
- [ ] Focus management on modals

### 6.4 Security Hardening

- [ ] Enable Supabase RLS on ALL tables (verify with `supabase test db`)
- [ ] Validate all Edge Function inputs with Zod
- [ ] Rate limiting on auth endpoints (Supabase built-in)
- [ ] CORS configuration for admin domain only
- [ ] Paystack webhook signature verification (HMAC-SHA512)
- [ ] No secrets in client bundle (use Supabase Vault)
- [ ] Content Security Policy headers on admin

### 6.5 Deployment

- [ ] **Supabase**: Production project with separate dev/staging/prod environments
- [ ] **Mobile**: EAS Build → App Store + Play Store submission
- [ ] **Admin**: Deploy Next.js to Vercel (or self-hosted)
- [ ] **CI/CD pipeline** (GitHub Actions):
  - On PR: lint + type check + unit tests
  - On merge to `main`: integration tests + deploy Edge Functions + deploy admin
  - On tag: EAS production build + submit to stores

### 6.6 Observability

- [ ] Sentry integration (mobile + web + Edge Functions)
- [ ] PostHog analytics events: sign_up, request_created, payment_completed, etc.
- [ ] Supabase Dashboard monitoring: query performance, auth events, storage usage
- [ ] Custom alerts: payment failures, high error rates

### 6.7 Acceptance Criteria

- [ ] All unit tests pass (80%+ coverage)
- [ ] E2E flows complete without errors
- [ ] Lighthouse score > 90 on admin dashboard
- [ ] App loads in < 3 seconds on mid-range device
- [ ] No critical Sentry errors in staging
- [ ] Paystack test payments complete end-to-end
- [ ] Both apps approved for App Store and Play Store review

---

## Design System

### Color Palette

| Token | Light | Dark |
|---|---|---|
| `--primary` | `#10B981` (Emerald 500) | `#34D399` (Emerald 400) |
| `--primary-dark` | `#047857` (Emerald 700) | `#059669` (Emerald 600) |
| `--background` | `#FAFAF9` (Gray 50) | `#020617` (Slate 950) |
| `--surface` | `#FFFFFF` | `#1E293B` (Slate 800) |
| `--text` | `#1C1917` (Gray 900) | `#F8FAFC` (Slate 50) |
| `--text-secondary` | `#57534E` (Gray 600) | `#94A3B8` (Slate 400) |
| `--border` | `#E7E5E4` (Gray 200) | `#334155` (Slate 700) |
| `--error` | `#F43F5E` (Rose 500) | `#FB7185` (Rose 400) |
| `--warning` | `#F59E0B` (Amber 500) | `#FBBF24` (Amber 400) |
| `--success` | `#10B981` (Emerald 500) | `#34D399` (Emerald 400) |
| `--info` | `#0EA5E9` (Sky 500) | `#38BDF8` (Sky 400) |

### Typography

| Token | Font | Size | Weight | Line Height |
|---|---|---|---|---|
| `display-lg` | Work Sans | 34px | 700 | 40px |
| `display-sm` | Work Sans | 28px | 700 | 34px |
| `heading-lg` | Work Sans | 22px | 700 | 28px |
| `heading-sm` | Work Sans | 18px | 600 | 24px |
| `body-lg` | Work Sans | 16px | 400 | 24px |
| `body-sm` | Work Sans | 14px | 400 | 20px |
| `caption` | Work Sans | 12px | 400 | 16px |
| `overline` | Work Sans | 11px | 600 | 14px |

### Status Colors

| Status | Background | Text | Dot |
|---|---|---|---|
| Pending | `#FEF3C7` | `#92400E` | `#F59E0B` |
| Assigned | `#DBEAFE` | `#1E40AF` | `#3B82F6` |
| On The Way | `#EDE9FE` | `#5B21B6` | `#8B5CF6` |
| Arrived | `#E0F2FE` | `#075985` | `#0EA5E9` |
| Picked Up | `#FEF3C7` | `#92400E` | `#F59E0B` |
| Completed | `#D1FAE5` | `#065F46` | `#10B981` |
| Cancelled | `#FFE4E6` | `#9F1239` | `#F43F5E` |

### Spacing Scale

`2 · 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64`px (8pt grid)

### Border Radius

`sm: 8 · md: 12 · lg: 16 · xl: 20 · 2xl: 24 · full: 9999`px

### Shadows (iOS)

| Token | Offset | Opacity | Radius |
|---|---|---|---|
| `sm` | 0, 1 | 0.05 | 3 |
| `md` | 0, 4 | 0.08 | 12 |
| `lg` | 0, 8 | 0.12 | 24 |
| `xl` | 0, 12 | 0.15 | 32 |

### Key Gradients

| Name | Colors |
|---|---|
| `primary` | `#059669 → #10B981 → #34D399` |
| `hero-card` | `#059669 → #047857` |
| `accent` | `#4F46E5 → #6366F1` |
| `dark-surface` | `#0F172A → #1E293B` |

---

## Non-Functional Requirements

### Performance

| Metric | Target |
|---|---|
| Time to Interactive (TTI) | < 3s on 4G |
| API response (p95) | < 500ms |
| Real-time latency | < 2s (location updates) |
| Image upload | < 5s for 5MB photo |
| Push notification delivery | < 5s from trigger |
| App binary size | < 50MB (iOS), < 30MB (Android) |

### Security

| Requirement | Implementation |
|---|---|
| Auth tokens | Supabase JWT (1h expiry + refresh) |
| RLS | Enforced on ALL tables |
| Input validation | Zod schemas on client + Edge Functions |
| Payment security | Paystack PCI DSS Level 1 |
| Secrets | Supabase Vault (never in client bundle) |
| HTTPS | Enforced by Supabase + Vercel |
| Rate limiting | Supabase Auth built-in + Edge Function custom |

### Scalability Targets

| Metric | Target |
|---|---|
| Concurrent users | 10,000 |
| Requests/day | 5,000 |
| Realtime connections | 1,000 concurrent |
| Database size | 50GB (1 year projection) |
| Storage (photos) | 500GB (1 year projection) |

### Monitoring & Alerting

| Event | Alert Channel |
|---|---|
| Payment failure rate > 5% | Slack + Email |
| API error rate > 2% | Sentry + Slack |
| Database CPU > 80% | Supabase Dashboard |
| Edge Function timeout | Sentry |
| 0 collectors online for > 1 hour | Admin notification |

---

## Appendices

### A. Environment Variables

```bash
# Supabase
EXPO_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...           # Edge Functions only

# Google Maps
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=AIza...
GOOGLE_DIRECTIONS_API_KEY=AIza...          # Edge Functions only

# Paystack
PAYSTACK_SECRET_KEY=sk_live_...            # Supabase Vault
PAYSTACK_PUBLIC_KEY=pk_live_...            # Client-safe

# Expo
EXPO_PUBLIC_PROJECT_ID=xxx

# Sentry
SENTRY_DSN=https://...

# PostHog
POSTHOG_API_KEY=phc_...
```

### B. API Endpoints (Edge Functions)

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/create-payment` | POST | Client | Initialize Paystack transaction |
| `/paystack-webhook` | POST | None (signature) | Handle payment confirmation |
| `/push-notification` | POST | Service Role | Send push via Expo Push API |
| `/optimize-route` | POST | Collector | Get optimized route via Google Directions |
| `/scheduled-reminders` | CRON | Service Role | Send 24h/1h pickup reminders |
| `/on-user-created` | Webhook | Trigger | Auto-create profile, send welcome |
| `/on-request-status-change` | Webhook | Trigger | Notify affected parties |

### C. Existing Feature Mapping

| Current Feature (v2) | v3 Equivalent | Phase |
|---|---|---|
| Firebase Auth (email/phone) | Supabase Auth | 1 |
| Firestore `users` collection | `profiles` table | 1 |
| Firestore `requests` collection | `requests` table | 2 |
| Firestore `notifications` collection | `notifications` table | 4 |
| Firestore `collectors` collection | `collectors` table | 1 |
| Cloud Function: `onRequestCreated` | DB Webhook → Edge Function | 2 |
| Cloud Function: `onRequestAccepted` | DB Webhook → Edge Function | 2 |
| Cloud Function: `onPickupCompleted` | DB Webhook → Edge Function | 4 |
| Express API (`/api/v1/requests`) | Supabase PostgREST + Edge Functions | 2 |
| Paystack integration | Edge Function + WebView | 4 |
| `RouteMap.tsx` (placeholder) | `react-native-maps` with live tracking | 3 |
| `notificationService.ts` (Expo only) | Supabase Edge Function + Expo Push | 4 |
| `collectorService.ts` | Shared service + Supabase RPC | 2 |
| `routingService.js` (Haversine) | Google Directions API | 3 |
| Dark mode (DarkModeContext) | NativeWind `dark:` class variants | 1 |
| Design tokens (theme.ts) | Tailwind CSS config + NativeWind | 1 |

### D. Migration Checklist (Firebase → Supabase)

> [!WARNING]
> This is a full rebuild, NOT a migration. Existing data should be exported from Firestore and imported to Supabase if needed.

1. Export Firestore `users` → import to `profiles`
2. Export Firestore `requests` → import to `requests` (map status names)
3. Export Firestore `collectors` → import to `collectors`
4. Export Firestore `notifications` → import to `notifications`
5. Transfer Cloud Storage files → Supabase Storage buckets
6. Update Firebase Auth users → Supabase Auth (use `supabase auth admin create-user`)
7. Verify data integrity with checksums

### E. Open Questions for Stakeholder

> [!IMPORTANT]
> These questions should be answered before Phase 2 begins:

1. **Multi-business support**: Should the system support multiple waste-collection businesses from day one, or start with a single business?
2. **Payment split**: Should payments be split automatically (collector gets X%, business gets Y%), or is it manual?
3. **Subscription model**: Any plans for subscription-based pricing (monthly unlimited pickups)?
4. **Multi-language**: Is i18n (English + local languages) needed for launch?
5. **Background tracking consent**: What's the privacy policy for collector GPS tracking?
6. **Target geography**: Ghana only at launch, or multi-country?
7. **Offline support**: Should collectors be able to record pickups offline and sync later?
8. **Photo requirements**: Are pickup photos mandatory or optional for completion?

---

> **End of PRD** — This document is designed to be self-contained. An AI agent can pick up any phase and implement it independently by referencing the schema, architecture, and acceptance criteria defined above.
