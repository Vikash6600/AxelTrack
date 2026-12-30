# AxlePulse — Full Backend & Sync Architecture Design

This document defines the production backend architecture for **AxlePulse** (Lorry Fleet Maintenance, Diesel Mileage & Component Lifecycle Platform), designed to connect seamlessly with both the **Mobile Expo app (`mobile/`)** and **Web app (`src/`)**.

> **Strict Domain Scope:** Fleet maintenance, diesel fuel efficiency (`km/L`), tyre lifecycle (`Original` / `Retreaded`), and oil/grease intervals only. **Zero** billing, invoicing, GST, or accounting tables/endpoints.

---

## 1. High-Level System Topology

```text
┌───────────────────────────┐       ┌───────────────────────────┐
│  Expo Mobile App (iOS/And)│       │   React + Vite Web App    │
│  • Offline Outbox Queue   │       │   • Realtime Dashboard    │
│  • AsyncStorage Cache     │       │   • Local Cache + Sync    │
└─────────────┬─────────────┘       └─────────────┬─────────────┘
              │  HTTPS / TLS + JWT                │  HTTPS / TLS + WSS
              └─────────────────┬─────────────────┘
                                ▼
┌───────────────────────────────────────────────────────────────┐
│                Supabase Backend Platform                      │
│  ┌──────────────┐  ┌──────────────────┐  ┌─────────────────┐  │
│  │ Auth (Phone  │  │ PostgREST +      │  │ Realtime        │  │
│  │ OTP / Email) │  │ Atomic PL/pgSQL  │  │ Subscriptions   │  │
│  │              │  │ RPC Functions    │  │ (org_id scoped) │  │
│  └──────┬───────┘  └────────┬─────────┘  └────────┬────────┘  │
│         │                   │                     │           │
│         ▼                   ▼                     ▼           │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │ PostgreSQL 15+ (Normalized Fleet Schema + Row-Level Sec)│  │
│  └─────────────────────────────────────────────────────────┘  │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │ Edge Functions (Deno) + pg_cron + Expo Push Digest      │  │
│  └─────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────┘
```

### Technology Choices & Why
| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Database** | **PostgreSQL 15+ (Supabase)** | Strong relational integrity (`FOREIGN KEY`, `CHECK`), `GENERATED ALWAYS` computed mileage columns, and transactional `FOR UPDATE` locking for concurrent odometer updates. |
| **API & Business Logic** | **PL/pgSQL RPCs + PostgREST** | Guarantees multi-table operations (`Log Trip` → update lorry odometer + create trip; `Replace Tyre` → archive history + reset position) execute atomically in a single ACID transaction. |
| **Auth & Tenancy** | **Supabase Auth (Phone OTP)** | Familiar login for Indian fleet owners & supervisors (`+91` OTP), mapped directly into organization memberships (`org_members`). |
| **Security** | **PostgreSQL Row-Level Security (RLS)** | Every row across every table is tenant-isolated (`org_id`) and role-checked inside the database engine—never solely in client code. |
| **Realtime Sync** | **Supabase Realtime (`postgres_changes`)** | When a bay supervisor logs a tyre replacement or oil change, the owner's **Truck at glance** Home & **Manage** bay update live. |
| **Offline First (Mobile)** | **Idempotent Outbox + `client_mutation_id`** | Trucks travel through highway dead zones. Mutations enqueue locally in `AsyncStorage` with a UUIDv4 `client_mutation_id` and flush safely without duplicating trips or tyre archives on retry. |
| **Scheduled Alerts** | **`pg_cron` + Deno Edge Function + Expo Push** | Scans `% used >= 70%` / `> 90%` tyres and oils daily and notifies the owner without heavy mobile background polling. |

---

## 2. Multi-Tenant & Role-Based Access Control (RBAC)

| Role | Scope & Permissions |
| :--- | :--- |
| **`owner`** | Full access: manage organization/members, add/edit/delete lorries, routes, drivers, log trips/oils/tyres, customize Home layout (`user_preferences`), export backups. |
| **`manager`** *(Bay Supervisor)* | Day-to-day maintenance & handover logging: log round trips, log tyre replacements, update target lifespans, log oil/grease changes, add drivers. Cannot delete lorries or change org ownership. |
| **`viewer`** *(Auditor / Partner)* | Read-only access across Home, Insights, Trips, Tyre History Archive, and Masters. |

### RLS Helper Functions
```sql
CREATE OR REPLACE FUNCTION public.is_org_member(target_org UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_members
    WHERE org_id = target_org AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_org_role(target_org UUID, allowed_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_members
    WHERE org_id = target_org
      AND user_id = auth.uid()
      AND role = ANY(allowed_roles)
  );
$$;
```

---

## 3. Complete PostgreSQL Schema (11 Tables)

### 3.1 Tenancy & User Settings
```sql
CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,                        -- e.g. 'Namakkal Roadlines Fleet'
  home_hub TEXT NOT NULL DEFAULT 'Namakkal',
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.org_members (
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'viewer')),
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, user_id)
);

-- Syncs Glacier/Obsidian theme & Master Settings Home section toggles across devices
CREATE TABLE public.user_preferences (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  theme_preference TEXT NOT NULL DEFAULT 'light'
    CHECK (theme_preference IN ('light', 'dark', 'system')),
  home_sections JSONB NOT NULL DEFAULT '{
    "heroMileage": true,
    "quickActions": true,
    "fleetLorries": true,
    "needsAction": true,
    "lastHandover": true
  }'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, org_id)
);
```

### 3.2 Fleet Core Entities (`vehicles`, `routes`, `drivers`)
```sql
CREATE TABLE public.vehicles (
  id TEXT PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  reg_number TEXT NOT NULL,
  wheel_config TEXT NOT NULL CHECK (wheel_config IN ('10','12','14','14_lift','16')),
  current_odometer INTEGER NOT NULL CHECK (current_odometer >= 0),
  active_route TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('On Trip','Service Bay','Idle / Handover')),
  model_name TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, reg_number)
);

CREATE TABLE public.routes (
  id TEXT PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  approx_distance_km INTEGER NOT NULL CHECK (approx_distance_km > 0),
  target_mileage_kml NUMERIC(5,2) NOT NULL CHECK (target_mileage_kml > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.drivers (
  id TEXT PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 3.3 Handover Trips (`trips`)
```sql
CREATE TABLE public.trips (
  id TEXT PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  vehicle_id TEXT NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  driver_id TEXT NOT NULL REFERENCES public.drivers(id),
  route_id TEXT REFERENCES public.routes(id) ON DELETE SET NULL,
  route TEXT NOT NULL,
  start_odo INTEGER NOT NULL CHECK (start_odo >= 0),
  end_odo INTEGER NOT NULL CHECK (end_odo > start_odo),
  distance_km INTEGER GENERATED ALWAYS AS (end_odo - start_odo) STORED,
  diesel_liters NUMERIC(10,2) NOT NULL CHECK (diesel_liters > 0),
  avg_mileage NUMERIC(6,3) GENERATED ALWAYS AS (
    ROUND(((end_odo - start_odo)::numeric / diesel_liters), 3)
  ) STORED,
  completed_at DATE NOT NULL,
  notes TEXT,
  client_mutation_id UUID UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 3.4 Tyre Lifecycle (`tire_positions`, `tire_history`)
```sql
CREATE TABLE public.tire_positions (
  id TEXT PRIMARY KEY,                       -- e.g. 'veh-4521__rear-1__L__outer'
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  vehicle_id TEXT NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  axle_id TEXT NOT NULL,                     -- 'steer-1'|'steer-2'|'lift-1'|'rear-1'|'rear-2'|'rear-3'
  side TEXT NOT NULL CHECK (side IN ('L','R')),
  sub_position TEXT NOT NULL CHECK (sub_position IN ('single','outer','inner')),
  pair_id TEXT NOT NULL,
  tire_type TEXT NOT NULL CHECK (tire_type IN ('Original','Retreaded')),
  brand TEXT NOT NULL,
  fitted_odo INTEGER NOT NULL CHECK (fitted_odo >= 0),
  fitted_date DATE NOT NULL,
  target_km INTEGER NOT NULL CHECK (target_km >= 1000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.tire_history (
  id TEXT PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  vehicle_id TEXT NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  position_id TEXT NOT NULL,
  axle_id TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('L','R')),
  sub_position TEXT NOT NULL CHECK (sub_position IN ('single','outer','inner')),
  pair_id TEXT NOT NULL,
  tire_type TEXT NOT NULL CHECK (tire_type IN ('Original','Retreaded')),
  brand TEXT NOT NULL,
  fitted_odo INTEGER NOT NULL CHECK (fitted_odo >= 0),
  removed_odo INTEGER NOT NULL CHECK (removed_odo >= fitted_odo),
  total_km_run INTEGER GENERATED ALWAYS AS (removed_odo - fitted_odo) STORED,
  removed_date DATE NOT NULL,
  client_mutation_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 3.5 Oil & Grease Maintenance (`oil_services`, `oil_service_history`)
```sql
CREATE TABLE public.oil_services (
  id TEXT PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  vehicle_id TEXT NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL
    CHECK (service_type IN ('engine_oil','crown_oil','gearbox_oil','wheel_grease')),
  interval_km INTEGER NOT NULL CHECK (interval_km >= 1000),
  last_changed_odo INTEGER NOT NULL CHECK (last_changed_odo >= 0),
  last_changed_date DATE NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (vehicle_id, service_type)
);

CREATE TABLE public.oil_service_history (
  id TEXT PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  oil_service_id TEXT NOT NULL REFERENCES public.oil_services(id) ON DELETE CASCADE,
  changed_odo INTEGER NOT NULL CHECK (changed_odo >= 0),
  changed_date DATE NOT NULL,
  brand_note TEXT,
  client_mutation_id UUID UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 3.6 Idempotent Sync Ledger & Indexes
```sql
CREATE TABLE public.sync_mutations (
  client_mutation_id UUID PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- High-value query indexes
CREATE INDEX idx_trips_org_completed ON public.trips (org_id, completed_at DESC);
CREATE INDEX idx_trips_vehicle ON public.trips (vehicle_id, completed_at DESC);
CREATE INDEX idx_tires_vehicle ON public.tire_positions (vehicle_id, pair_id);
CREATE INDEX idx_tire_hist_org_removed ON public.tire_history (org_id, removed_date DESC);
CREATE INDEX idx_oil_vehicle ON public.oil_services (vehicle_id);
```

---

## 4. Atomic Transactional RPC Contracts

All write workflows go through PL/pgSQL RPCs so state stays 100% consistent even under flaky mobile connections.

### 4.1 `rpc_log_handover_trip`
- **Inputs:** `p_org_id, p_vehicle_id, p_driver_id, p_new_driver_name, p_new_driver_phone, p_route_id, p_route, p_start_odo, p_end_odo, p_diesel_liters, p_completed_at, p_notes, p_client_mutation_id`
- **Transaction Steps:**
  1. Verify caller has role `('owner', 'manager')` on `p_org_id`.
  2. Check `sync_mutations` for `p_client_mutation_id`; if found, return existing trip cleanly (idempotent replay).
  3. Lock `vehicles` row `FOR UPDATE`.
  4. If `p_new_driver_name` is supplied, insert into `drivers`.
  5. Validate `p_end_odo > p_start_odo` and `p_diesel_liters > 0`, insert into `trips`.
  6. Update `vehicles`:
     - `current_odometer = GREATEST(current_odometer, p_end_odo)`
     - `active_route = p_route`
     - `updated_at = now()`
  7. Record `p_client_mutation_id` in `sync_mutations` and return `{ trip, vehicle, driver }`.

### 4.2 `rpc_replace_tires`
- **Inputs:** `p_org_id, p_vehicle_id, p_position_ids[], p_tire_type, p_brand, p_fitted_odo, p_fitted_date, p_target_km, p_client_mutation_id`
- **Transaction Steps:**
  1. Authorize role `('owner', 'manager')`; check idempotency in `sync_mutations`.
  2. Loop through `tire_positions` matching `id = ANY(p_position_ids)` `FOR UPDATE`:
     - Archive existing fitted tyre into `tire_history` with `removed_odo = p_fitted_odo`, `removed_date = p_fitted_date`.
     - Update `tire_positions` row to new `tire_type`, `brand`, `fitted_odo`, `fitted_date`, `target_km`.
  3. If `p_fitted_odo > vehicle.current_odometer`, advance `vehicles.current_odometer`.
  4. Record `sync_mutations` and return updated `{ updated_tires, inserted_history }`.

### 4.3 `rpc_log_oil_service`
- **Inputs:** `p_org_id, p_oil_service_id, p_changed_odo, p_changed_date, p_brand_note, p_client_mutation_id`
- **Transaction Steps:**
  1. Authorize role `('owner', 'manager')`; check idempotency.
  2. Insert record into `oil_service_history`.
  3. Update `oil_services.last_changed_odo = GREATEST(last_changed_odo, p_changed_odo)` and `last_changed_date = p_changed_date`.
  4. Record `sync_mutations`.

### 4.4 `rpc_add_or_update_vehicle`
- Creates or updates `vehicles`, automatically reconciles `tire_positions` slots (`10` / `12` / `14` / `14_lift` / `16`) using deterministic `axleLayouts` slot IDs, and provisions the 4 default rows in `oil_services` (`80,000` / `1,00,000` / `1,00,000` / `50,000 km`).

---

## 5. Offline-First Mobile Sync & Conflict Rules

Indian long-haul routes frequently lose cellular signal. The mobile app uses a local cache + outbox queue:

```text
User Action (Offline or Online)
   │
   ├─► 1. Optimistic Update in Local FleetStore (UI responds in < 16ms)
   ├─► 2. Enqueue Mutation { id: uuid(), rpc, payload, createdAt } in AsyncStorage
   └─► 3. Sync Worker (runs on app foreground, NetInfo online, or immediately):
             ├─ Success ──► Remove from Outbox + reconcile server timestamp
             ├─ 23505 (Duplicate client_mutation_id) ──► Already applied; drop from Outbox
             └─ 4xx Validation Error ──► Pause item & surface actionable banner to Owner
```

- **Odometer Monotonicity Guard:** Because `vehicles.current_odometer` only moves upward via `GREATEST(current_odometer, new_odo)`, out-of-order delayed syncs from two phones will never rewind the truck's master odometer.

---

## 6. Push Alerts & Background Jobs (Edge Functions)

- **`fleet-alert-digest` (Scheduled daily at `07:30 IST` via `pg_cron` + Edge Function):**
  - Computes fleet-wide wear ratios from `tire_positions` + `oil_services` vs. `vehicles.current_odometer`.
  - Triggers **Expo Push Notifications** (`owner` & `manager` tokens stored in `push_tokens`) when:
    - Any tyre crosses **`> 90%`** (`Change Now`) or first crosses **`>= 70%`** (`Due Soon`).
    - Any oil/grease interval crosses **`> 90%`** (`Overdue`) or **`>= 70%`** (`Service Soon`).
- **`fleet-json-backup` (Edge Function, On-Demand):**
  - Exports full organization telemetry snapshot (`vehicles`, `routes`, `drivers`, `trips`, `tire_positions`, `tire_history`, `oil_services`) as downloadable JSON directly from **Master Settings → Backup Fleet Data**.

---

## 7. Phased Client Integration Plan (`useFleetStore.tsx`)

The existing local-first stores (`src/store/useFleetStore.tsx` and `mobile/src/store/useFleetStore.tsx`) already share the exact normalized entities above. Integrating this backend requires only swapping storage calls inside a `FleetRepository` adapter:

1. **Phase 1 (Supabase Project Setup):** Run SQL migrations (`0001_schema.sql`, `0002_rls.sql`, `0003_rpcs.sql`) and seed the Namakkal demo fleet.
2. **Phase 2 (Auth & Org Bootstrap):** Add Phone OTP login screen + `org_members` resolution on launch.
3. **Phase 3 (Repository + Outbox):** Wire `FleetRepository` (`fetchFleetSnapshot`, `enqueueMutation`, `subscribeRealtime`) into `useFleetStore` and `user_preferences` into `ThemeProvider` / `homeSectionsStore`.
4. **Phase 4 (Edge Alerts & Backup):** Deploy `fleet-alert-digest` and `fleet-json-backup` Edge Functions and wire `Export JSON` in **Master Settings**.
