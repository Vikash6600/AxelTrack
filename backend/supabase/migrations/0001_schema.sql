-- AxlePulse Fleet Telemetry — 0001 Schema
-- Scope: Strictly heavy commercial lorry maintenance, fuel mileage (km/L),
-- tyre lifecycle (Original | Retreaded), and oil/grease intervals.
-- Zero billing, invoicing, or accounting tables.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Multi-Tenant Organizations, Members & User Preferences (Master Settings)
-- ---------------------------------------------------------------------------
create table if not exists public.organizations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(trim(name)) between 1 and 120),
  city       text not null default 'Namakkal' check (char_length(city) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.org_members (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations (id) on delete cascade,
  user_id    uuid not null,
  role       text not null check (role in ('owner', 'manager', 'driver')),
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);
create index if not exists org_members_user_idx on public.org_members (user_id, org_id);

create table if not exists public.user_preferences (
  user_id         uuid primary key,
  org_id          uuid references public.organizations (id) on delete set null,
  theme_mode      text not null default 'light' check (theme_mode in ('light', 'dark', 'system')),
  home_sections   jsonb not null default '{
    "heroMileage": true,
    "quickActions": true,
    "fleetLorries": true,
    "needsAction": true,
    "lastHandover": true
  }'::jsonb,
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Fleet Masters: Vehicles, Routes, Drivers
-- ---------------------------------------------------------------------------
create table if not exists public.vehicles (
  id               text primary key check (char_length(trim(id)) between 2 and 80),
  org_id           uuid not null references public.organizations (id) on delete cascade,
  reg_number       text not null check (char_length(trim(reg_number)) between 4 and 32),
  model_name       text check (model_name is null or char_length(model_name) <= 80),
  wheel_config     text not null check (wheel_config in ('10', '12', '14', '14_lift', '16')),
  current_odometer integer not null check (current_odometer >= 0),
  active_route     text not null default 'Namakkal Yard' check (char_length(active_route) <= 180),
  status           text not null default 'On Trip' check (status in ('On Trip', 'At Yard', 'Service Bay')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz
);
create unique index if not exists vehicles_org_reg_unique
  on public.vehicles (org_id, lower(reg_number)) where deleted_at is null;
create index if not exists vehicles_org_idx on public.vehicles (org_id) where deleted_at is null;

create table if not exists public.routes (
  id                 text primary key check (char_length(trim(id)) between 2 and 80),
  org_id             uuid not null references public.organizations (id) on delete cascade,
  name               text not null check (char_length(trim(name)) between 2 and 180),
  approx_distance_km integer not null check (approx_distance_km > 0),
  target_mileage_kml numeric(6, 2) not null check (target_mileage_kml > 0),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz
);
create unique index if not exists routes_org_name_unique
  on public.routes (org_id, lower(name)) where deleted_at is null;

create table if not exists public.drivers (
  id         text primary key check (char_length(trim(id)) between 2 and 80),
  org_id     uuid not null references public.organizations (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 120),
  phone      text not null default '+91 —' check (char_length(phone) <= 32),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists drivers_org_idx on public.drivers (org_id) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- 3. Per-Trip Handover Logs (No Daily Diesel Logs)
-- ---------------------------------------------------------------------------
create table if not exists public.trips (
  id            text primary key check (char_length(trim(id)) between 2 and 80),
  org_id        uuid not null references public.organizations (id) on delete cascade,
  vehicle_id    text not null references public.vehicles (id) on delete cascade,
  driver_id     text not null references public.drivers (id) on delete restrict,
  route_id      text references public.routes (id) on delete set null,
  route         text not null check (char_length(trim(route)) between 2 and 200),
  start_odo     integer not null check (start_odo >= 0),
  end_odo       integer not null check (end_odo > start_odo),
  distance_km   integer generated always as (end_odo - start_odo) stored,
  diesel_liters numeric(10, 2) not null check (diesel_liters > 0),
  avg_mileage   numeric(10, 4) generated always as ((end_odo - start_odo)::numeric / diesel_liters) stored,
  completed_at  date not null,
  notes         text check (notes is null or char_length(notes) <= 500),
  created_at    timestamptz not null default now()
);
create index if not exists trips_org_date_idx on public.trips (org_id, completed_at desc);
create index if not exists trips_vehicle_date_idx on public.trips (vehicle_id, completed_at desc);
create index if not exists trips_driver_idx on public.trips (driver_id, completed_at desc);

-- ---------------------------------------------------------------------------
-- 4. Tyre Lifecycle: Live Positions & Position History Archive
-- ---------------------------------------------------------------------------
create table if not exists public.tire_positions (
  id           text primary key check (char_length(trim(id)) between 4 and 120),
  org_id       uuid not null references public.organizations (id) on delete cascade,
  vehicle_id   text not null references public.vehicles (id) on delete cascade,
  axle_id      text not null check (char_length(axle_id) between 2 and 32),
  side         text not null check (side in ('L', 'R')),
  sub_position text not null check (sub_position in ('single', 'outer', 'inner')),
  pair_id      text not null check (char_length(pair_id) between 4 and 100),
  tire_type    text not null check (tire_type in ('Original', 'Retreaded')),
  brand        text not null check (char_length(trim(brand)) between 1 and 120),
  fitted_odo   integer not null check (fitted_odo >= 0),
  fitted_date  date not null,
  target_km    integer not null check (target_km > 0),
  updated_at   timestamptz not null default now(),
  unique (vehicle_id, axle_id, side, sub_position)
);
create index if not exists tire_positions_vehicle_idx on public.tire_positions (vehicle_id);
create index if not exists tire_positions_pair_idx on public.tire_positions (pair_id);

create table if not exists public.tire_history (
  id           text primary key check (char_length(trim(id)) between 2 and 120),
  org_id       uuid not null references public.organizations (id) on delete cascade,
  vehicle_id   text not null references public.vehicles (id) on delete cascade,
  position_id  text not null,
  axle_id      text not null,
  side         text not null check (side in ('L', 'R')),
  sub_position text not null check (sub_position in ('single', 'outer', 'inner')),
  pair_id      text not null,
  tire_type    text not null check (tire_type in ('Original', 'Retreaded')),
  brand        text not null check (char_length(trim(brand)) between 1 and 120),
  fitted_odo   integer not null check (fitted_odo >= 0),
  removed_odo  integer not null check (removed_odo >= fitted_odo),
  total_km_run integer generated always as (removed_odo - fitted_odo) stored,
  removed_date date not null,
  created_at   timestamptz not null default now()
);
create index if not exists tire_history_position_idx on public.tire_history (position_id, removed_date desc);
create index if not exists tire_history_org_date_idx on public.tire_history (org_id, removed_date desc);

-- ---------------------------------------------------------------------------
-- 5. Oil & Grease Preventive Maintenance + Service History
-- ---------------------------------------------------------------------------
create table if not exists public.oil_services (
  id               text primary key check (char_length(trim(id)) between 2 and 120),
  org_id           uuid not null references public.organizations (id) on delete cascade,
  vehicle_id       text not null references public.vehicles (id) on delete cascade,
  service_type     text not null check (service_type in ('engine_oil', 'crown_oil', 'gearbox_oil', 'wheel_grease')),
  interval_km      integer not null check (interval_km > 0),
  last_changed_odo integer not null check (last_changed_odo >= 0),
  last_changed_date date not null,
  updated_at       timestamptz not null default now(),
  unique (vehicle_id, service_type)
);
create index if not exists oil_services_vehicle_idx on public.oil_services (vehicle_id);

create table if not exists public.oil_service_history (
  id             text primary key check (char_length(trim(id)) between 2 and 120),
  org_id         uuid not null references public.organizations (id) on delete cascade,
  oil_service_id text not null references public.oil_services (id) on delete cascade,
  changed_odo    integer not null check (changed_odo >= 0),
  changed_date   date not null,
  brand_note     text check (brand_note is null or char_length(brand_note) <= 200),
  created_at     timestamptz not null default now()
);
create index if not exists oil_history_service_idx on public.oil_service_history (oil_service_id, changed_date desc);

-- ---------------------------------------------------------------------------
-- 6. Offline-First Sync Idempotency & Audit Ledger
-- ---------------------------------------------------------------------------
create table if not exists public.sync_mutations (
  client_mutation_id text primary key,
  org_id             uuid not null references public.organizations (id) on delete cascade,
  user_id            uuid,
  action_type        text not null,
  payload            jsonb not null,
  response_snapshot  jsonb,
  status             text not null check (status in ('applied', 'failed')),
  error_message      text,
  applied_at         timestamptz not null default now()
);
create index if not exists sync_mutations_org_idx on public.sync_mutations (org_id, applied_at desc);
