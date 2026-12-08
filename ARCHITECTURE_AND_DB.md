# AxlePulse — Complete Architecture, Implementation & Database Guide

This document details how **AxlePulse** (Lorry Fleet Maintenance, Mileage & Tire Telemetry) is built, how every UI module and state action works, and which database tables/columns each user action reads and mutates.

---

## 1. Tech Stack & Design System

| Layer | Technology / Choice | Purpose |
| :--- | :--- | :--- |
| **UI Framework** | React 19 + TypeScript + Vite | Strictly typed single-page workspace with fast HMR & production bundling |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) | Custom Liquid Glass tokens (`backdrop-filter: blur(22px) saturate(180%)`), specular highlights, and `#059669` / `#10B981` Emerald on `#F5F8F6` porcelain surfaces |
| **Typography** | `Plus Jakarta Sans` + `JetBrains Mono` | Clean geometric labels + fixed-width `tabular-nums` for odometers, km, liters, and `km/L` |
| **Locale** | `en-IN` (`src/utils/format.ts`) | Indian comma grouping (`2,48,600 km`, `1,00,000 km`) across all distances and intervals |
| **Animations** | `framer-motion` (`MotionConfig reducedMotion="user"`) | GPU-composited transforms (`scale`, `translate`, `scaleX`, `opacity`), SVG `pathLength` leader lines, `layoutId` pill indicators, and spring-animated bottom sheet |
| **Testing** | Vitest | Unit tests for Indian formatting, axle slot generation (`10W`/`12W`/`14W`/`14W-L`/`16W`), thresholds, Route Master stats, and zero-denominator guards |
| **Persistence** | Normalized `FleetState` in `localStorage` (`axle_pulse_fleet_state_v2`) | Debounced (`150ms`) local-first persistence structured 1:1 for Supabase / PostgreSQL migration |

---

## 2. Project File & Module Map

```text
src/
├── types/fleet.ts                         # Normalized DB entity TypeScript interfaces
├── utils/
│   ├── format.ts                          # Indian comma formatting (en-IN), km, km/L, dates
│   ├── axleLayouts.ts                     # Deterministic 10W, 12W, 14W, 14W-Lift, 16W SVG coordinates & slot generator
│   ├── telemetry.ts                       # Pure reactive selectors: tire wear, pair wear, oil intervals, driver/route stats, fleet summaries
│   └── telemetry.test.ts                  # Vitest unit test suite (7 test blocks)
├── data/seedFleet.ts                      # Pre-seeded Namakkal long-haul fleet, routes, drivers, trips, tires, oil records
├── store/
│   ├── useFleetStore.tsx                  # Central React Context store, validation guards, debounced storage sync
│   └── useTheme.tsx                       # Borewise Dark (default) / Light theme provider
└── components/
    ├── layout/
    │   ├── TopTelemetryBar.tsx            # Sticky header with truck switcher, alerts & Dark/Light toggle
    │   ├── GlassTabBar.tsx                # Borewise Apple Music–style floating bottom 5-tab glass capsule
    │   └── MobileBottomSheet.tsx          # Spring-animated mobile slide-up tire sheet
    ├── screens/
    │   ├── HomeScreen.tsx                 # Borewise-style Home (Hero card, 5 Quick Action tiles, Fleet Distance, Needs Action)
    │   └── InsightsScreen.tsx             # Fleet Insights (SVG mileage trend, axle class bars, Original vs Retreaded life, route & driver rankings)
    ├── dashboard/
    │   ├── DieselTripMasterPanel.tsx      # Full searchable/filterable Diesel & Trip Details register
    │   ├── TripDetailModal.tsx            # Full handover breakdown modal when clicking any trip
    │   ├── QuickTripModal.tsx             # Dedicated Quick Action modal for logging a completed round trip
    │   └── QuickOilModal.tsx              # Dedicated Quick Action modal for logging Engine/Crown/Gearbox/Grease service
    ├── chassis/
    │   ├── LorryChassisBay.tsx            # Blueprint service bay, pan/zoom camera focus, Pair/Single toggle, Auto-Scan tour
    │   ├── LorryVectorSvg.tsx             # Top-down vector lorry anatomy (cabin, steel rails, driveshaft, diffs, tanks, axles)
    │   ├── TireUnit.tsx                   # Sculpted tire SVG with radar ring, laser sweep, rolling tread & floating status pill
    │   └── TireReplacementModal.tsx       # One-tap replacement modal (archives old tire, resets counter to 0 km)
    ├── inspector/
    │   ├── TireInspectorPanel.tsx         # Radial wear gauge, count-up km, target lifespan editor, Position History
    │   └── OilTrackerPanel.tsx            # 2x2 Oil & Grease cards with scaleX progress bars & inline service logging
    ├── masters/
    │   └── MastersPanel.tsx               # Route Master, Driver Master, and Lorry Master CRUD registers
    └── fleet/
        └── VehicleConfigModal.tsx         # Add lorry or reconfigure axle layout (10W/12W/14W/14W-Lift/16W)
```

---

## 3. Database Schema (PostgreSQL / Supabase Ready)

The frontend state (`FleetState` in `src/types/fleet.ts`) maps directly to **7 normalized tables** (no billing/invoicing tables):

### 1. `vehicles`
Stores every heavy commercial lorry in the fleet.
```sql
CREATE TABLE vehicles (
  id TEXT PRIMARY KEY,
  reg_number TEXT NOT NULL UNIQUE,          -- e.g. 'TN 28 AB 4521'
  wheel_config TEXT NOT NULL CHECK (wheel_config IN ('10','12','14','14_lift','16')),
  current_odometer INTEGER NOT NULL CHECK (current_odometer >= 0),
  active_route TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('On Trip','Service Bay','Idle / Handover')),
  model_name TEXT
);
```

### 2. `routes` *(Route Master)*
Stores standardized round-trip corridors and expected mileage benchmarks (`km/L`).
```sql
CREATE TABLE routes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,                       -- e.g. 'Namakkal → Delhi → Madurai → Namakkal'
  approx_distance_km INTEGER NOT NULL CHECK (approx_distance_km > 0),
  target_mileage_kml NUMERIC(5,2) NOT NULL CHECK (target_mileage_kml > 0)
);
```

### 3. `drivers` *(Driver Master)*
Stores fleet drivers for handover assignment and mileage leaderboard analytics.
```sql
CREATE TABLE drivers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL
);
```

### 4. `trips` *(Diesel & Trip Handover Register)*
Stores completed full-tank round-trip handovers (liters & `km/L` only; no monetary billing).
```sql
CREATE TABLE trips (
  id TEXT PRIMARY KEY,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  driver_id TEXT NOT NULL REFERENCES drivers(id),
  route_id TEXT REFERENCES routes(id) ON DELETE SET NULL,
  route TEXT NOT NULL,
  start_odo INTEGER NOT NULL CHECK (start_odo >= 0),
  end_odo INTEGER NOT NULL CHECK (end_odo > start_odo),
  distance_km INTEGER NOT NULL CHECK (distance_km > 0),
  diesel_liters NUMERIC(10,2) NOT NULL CHECK (diesel_liters > 0),
  avg_mileage NUMERIC(6,3) NOT NULL,        -- distance_km / diesel_liters
  completed_at DATE NOT NULL,
  notes TEXT
);
```

### 5. `tire_positions`
Stores every active wheel slot mounted on a vehicle (`10`, `12`, `14`, or `16` rows per lorry).
```sql
CREATE TABLE tire_positions (
  id TEXT PRIMARY KEY,                      -- e.g. 'veh-tn28-4521__rear-1__L__outer'
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  axle_id TEXT NOT NULL,                    -- 'steer-1' | 'steer-2' | 'lift-1' | 'rear-1' | 'rear-2' | 'rear-3'
  side TEXT NOT NULL CHECK (side IN ('L','R')),
  sub_position TEXT NOT NULL CHECK (sub_position IN ('single','outer','inner')),
  pair_id TEXT NOT NULL,                    -- Groups inner + outer duals for Pair Mode
  tire_type TEXT NOT NULL CHECK (tire_type IN ('Original','Retreaded')),
  brand TEXT NOT NULL,
  fitted_odo INTEGER NOT NULL CHECK (fitted_odo >= 0),
  fitted_date DATE NOT NULL,
  target_km INTEGER NOT NULL CHECK (target_km >= 1000)
);
```

### 6. `tire_history`
Immutable archive of every removed tire from every wheel position.
```sql
CREATE TABLE tire_history (
  id TEXT PRIMARY KEY,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  position_id TEXT NOT NULL,
  axle_id TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('L','R')),
  sub_position TEXT NOT NULL CHECK (sub_position IN ('single','outer','inner')),
  pair_id TEXT NOT NULL,
  tire_type TEXT NOT NULL CHECK (tire_type IN ('Original','Retreaded')),
  brand TEXT NOT NULL,
  fitted_odo INTEGER NOT NULL,
  removed_odo INTEGER NOT NULL,
  total_km_run INTEGER NOT NULL CHECK (total_km_run >= 0),
  removed_date DATE NOT NULL
);
```

### 7. `oil_services` (+ `history[]` / `oil_service_history`)
Stores the 4 lubrication intervals per vehicle (`engine_oil`, `crown_oil`, `gearbox_oil`, `wheel_grease`) and their historical service records.
```sql
CREATE TABLE oil_services (
  id TEXT PRIMARY KEY,                      -- e.g. 'veh-tn28-4521__engine_oil'
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL CHECK (service_type IN ('engine_oil','crown_oil','gearbox_oil','wheel_grease')),
  interval_km INTEGER NOT NULL CHECK (interval_km >= 1000),
  last_changed_odo INTEGER NOT NULL CHECK (last_changed_odo >= 0),
  last_changed_date DATE NOT NULL
);

CREATE TABLE oil_service_history (
  id TEXT PRIMARY KEY,
  oil_service_id TEXT NOT NULL REFERENCES oil_services(id) ON DELETE CASCADE,
  changed_odo INTEGER NOT NULL,
  changed_date DATE NOT NULL,
  brand_note TEXT
);
```

---

## 4. Action → Database Impact Matrix (How Every Flow Mutates Data)

| User Action (UI Trigger) | Store Function (`useFleetStore.tsx`) | Tables Mutated (Write Operations) | Reactive Downstream Updates (Read Calculations) |
| :--- | :--- | :--- | :--- |
| **Log Handover Trip** (Quick Action `+` → `QuickTripModal`) | `logTrip(input)` | **INSERT** `trips`<br>**INSERT** `drivers` *(if "Add New Driver" used)*<br>**UPDATE** `vehicles` (`current_odometer = MAX(current_odometer, end_odo)`, `active_route`) | Automatically increases `kmRun` and `% used` on **all** `tire_positions` and **all 4** `oil_services` for that lorry; updates Diesel Master totals, Route averages, and Driver Leaderboard |
| **Log Tire Replacement** (`TireInspectorPanel` / Quick Action → `TireReplacementModal`) | `replaceTires(input)` | **INSERT** `tire_history` (1 row in Single Mode, 2 rows in Pair Mode)<br>**UPDATE** `tire_positions` (`tire_type`, `brand`, `fitted_odo`, `fitted_date`, `target_km`) | Resets selected tire(s) counter to `0 km` (or `current_odometer - fitted_odo`), switches chassis color to **Good (Green)**, updates Fleet Alert counts |
| **Edit Tire Target Lifespan** (`TireInspectorPanel` inline edit) | `updateTireTarget(ids, targetKm)` | **UPDATE** `tire_positions` (`target_km`) | Recalculates `% used`, `remainingKm`, and health status (`<70%` / `70–90%` / `>90%`) |
| **Log Oil / Grease Service** (`OilTrackerPanel` or Quick Action `+` → `QuickOilModal`) | `logOilService(input)` | **UPDATE** `oil_services` (`last_changed_odo`, `last_changed_date`)<br>**INSERT** `oil_service_history` (prepended to `history[]`) | Resets that fluid's `kmRun` bar to `0 km` (`Good`), updates `nextOilDue` KPI card |
| **Edit Oil / Grease Interval** (`OilTrackerPanel` inline edit) | `updateOilInterval(id, intervalKm)` | **UPDATE** `oil_services` (`interval_km`) | Recalculates `% used`, `remainingKm`, and alert status |
| **Add New Lorry** (Quick Action `+` / Top Bar → `VehicleConfigModal`) | `addVehicle(input)` | **INSERT** `vehicles`<br>**INSERT** `tire_positions` (`10`/`12`/`14`/`16` slots)<br>**INSERT** `oil_services` (4 default intervals) | Adds truck card to Fleet Strip and Lorry Master matrix |
| **Change Wheel Layout** (Gear button → `VehicleConfigModal`) | `updateVehicle(id, patch)` | **UPDATE** `vehicles`<br>**RECONCILE** `tire_positions` (preserves matching axles, initializes newly added axles at `current_odometer`) | Morphs `LorryVectorSvg` chassis rails and axle count smoothly |
| **Add / Edit / Delete Route** (`MastersPanel` → Route Master) | `addRoute`, `updateRoute`, `deleteRoute` | **INSERT / UPDATE / DELETE** `routes` | Updates Quick Trip route dropdown and Route Benchmark badges (`Above Target` / `Below Target`) |
| **Add / Edit Driver** (`MastersPanel` → Driver Master) | `addDriver`, `updateDriver` | **INSERT / UPDATE** `drivers` | Updates Driver picker in Quick Trip Modal and Driver Leaderboard |

---

## 5. Key Calculation Formulas & Safety Guards (`src/utils/telemetry.ts`)

1. **Tire Distance & Wear %:**
   - `kmRun = Math.max(0, vehicle.current_odometer - tire.fitted_odo)`
   - `percentUsed = (kmRun / Math.max(1, tire.target_km)) * 100`
   - Thresholds: `< 70%` → **Good** (Emerald), `70–90%` → **Due Soon** (Amber), `> 90%` → **Change Now** (Red).
2. **Pair Mode Aggregation:**
   - Dual rear wheels share `pair_id`. If inner and outer tires were ever changed separately (`hasSplitWear = true`), Pair Mode surfaces the higher-wear tire's percentage so overdue inner tires are never masked.
3. **Per-Trip Fuel Mileage (`km/L`):**
   - Strictly guards `end_odo > start_odo` and `diesel_liters > 0` before saving (`avg_mileage = (end_odo - start_odo) / diesel_liters`).
4. **Driver & Route Weighted Average:**
   - `weightedAvg = sum(distance_km) / sum(diesel_liters)` (never an unweighted mean of trip averages), guarded against `0` total diesel.

---

## 6. Performance & Liquid Glass UI Architecture

- **Liquid Glass Surfaces (`src/index.css`):** Translucent glass cards (`rgba(255,255,255,0.74)` + `backdrop-filter: blur(20px) saturate(175%)`), inner top specular edge (`inset 0 1px 0 rgba(255,255,255,0.88)`), and a subtle emerald ambient mesh backdrop so glass panels stay crisp and readable.
- **Focused Dashboard + Quick Action Hub (`QuickActionDock.tsx`):** The main Overview stays calm and uncluttered (showing only Tire Inspector/Watchlist, compact 2×2 Oil Readiness, and recent 3 trips), while the Borewise-style floating **`+ Quick Action`** button opens dedicated modals (`QuickTripModal`, `QuickOilModal`, `TireReplacementModal`, `VehicleConfigModal`) from anywhere.
- **60 FPS Optimizations:** `React.memo` on `TireUnit`, `LorryVectorSvg`, `FleetOverviewStrip`, `OilTrackerPanel`, `DieselTripMasterPanel`, and `MastersPanel`; `useMemo` derived selectors; `useDeferredValue` on search filtering; progressive row slicing (`20` rows + `Show More`); GPU-only `transform`/`scaleX`/`opacity` animations; and conditionally mounted modals.
