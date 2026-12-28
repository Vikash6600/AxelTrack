# AxlePulse — Complete Architecture, Implementation & Database Guide

This document details how **AxlePulse** (Lorry Fleet Maintenance, Mileage & Tire Telemetry) is built, what each of the 5 screens holds, every calculation formula & threshold, and which database tables/columns each user action reads and mutates.

---

## 1. Tech Stack & Borewise-Inspired Design System

| Layer | Technology / Choice | Purpose |
| :--- | :--- | :--- |
| **UI Framework** | React 19 + TypeScript + Vite | Strictly typed single-page workspace with fast HMR & production bundling |
| **Theme & Styling** | Tailwind CSS v4 + CSS Theme Tokens (`src/index.css`, `src/store/useTheme.tsx`) | **Dark Theme (Default):** `#0B0F0E` near-black canvas, `#151B19` surfaces, `#26302D` hairlines, `#48B89F` emerald-teal accent, desaturated status tokens (`#4CB07D` Good, `#E0A445` Due Soon, `#E2766B` Change Now). **Light Theme:** `#F5F7F6` / `#FFFFFF` / `#059669` via header toggle |
| **Navigation** | Floating Apple Music–style **`GlassTabBar`** (`src/components/layout/GlassTabBar.tsx`) | Frosted glass bottom capsule with a spring-animated `layoutId` Liquid Glass lens across **Home · Chassis · Insights · Trips · Masters** |
| **Typography** | `Plus Jakarta Sans` + `JetBrains Mono` | Clean geometric labels + fixed-width `tabular-nums` for odometers, km, liters, and `km/L` |
| **Locale** | `en-IN` (`src/utils/format.ts`) | Indian comma grouping (`2,48,600 km`, `1,00,000 km`) across all distances and intervals |
| **Animations** | `framer-motion` (`MotionConfig reducedMotion="user"`) | GPU-composited transforms (`scale`, `translate`, `scaleX`, `opacity`), SVG `pathLength` leader lines, `layoutId` lenses, and spring-animated mobile bottom sheet |
| **Testing** | Vitest | Unit tests (`src/utils/telemetry.test.ts`) for Indian formatting, axle layouts, thresholds, Route Master stats, and zero-denominator guards |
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
│   └── useTheme.tsx                       # Borewise Dark (default) / Light theme provider (persisted in localStorage)
└── components/
    ├── layout/
    │   ├── TopTelemetryBar.tsx            # Sticky header with lorry switcher, wheel badge, alerts & Dark/Light toggle
    │   ├── GlassTabBar.tsx                # Floating bottom 5-tab Apple Music–style glass capsule
    │   └── MobileBottomSheet.tsx          # Spring-animated mobile slide-up tire sheet
    ├── screens/
    │   ├── HomeScreen.tsx                 # Borewise-style Home (Hero card, 5 Quick Action tiles, Fleet Distance, Needs Action)
    │   └── InsightsScreen.tsx             # Fleet Insights (SVG mileage trend, axle class bars, Original vs Retreaded life, route & driver rankings)
    ├── dashboard/
    │   ├── DieselTripMasterPanel.tsx      # Full searchable/filterable Diesel & Trip Details register + Driver Leaderboard
    │   ├── TripDetailModal.tsx            # Full handover breakdown modal when clicking any trip
    │   ├── QuickTripModal.tsx             # Dedicated modal for logging a completed round trip
    │   └── QuickOilModal.tsx              # Dedicated modal for logging Engine/Crown/Gearbox/Grease service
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

## 3. Screen-by-Screen Functionality Breakdown

### Screen 1: Home (`src/components/screens/HomeScreen.tsx`)
- **Greeting & Lorry Switcher Pills:** Time-of-day greeting, date, and clickable lorry pills showing registration, wheel badge, and odometer.
- **Hero Summary Card:** Selected lorry's Master Odometer, active route, `km/L` badge, Diesel Logged (`L`), Tire Health (`Good · Due`), Next Oil/Grease remaining km, and one-tap jump into **Chassis**.
- Home offers Log Trip, Chassis and Insights. Manage contains the maintenance controls.
- **Fleet Distance Card:** Fleet-wide logged km, round-trip count, fleet weighted `km/L`, per-truck distance bars, and `On Trip` / `Service Bay` counts.
- **Needs Action (`TOP_ACTIONS = 3` + `See all N`):** Aggregates all fleet-wide tires `>= 70%`, oils `>= 70%`, and recent trips `<= -0.15 km/L` below Route Master target. Clicking any item jumps straight to that lorry and screen.

### Screen 2: Chassis (`LorryChassisBay.tsx` + `TireInspectorPanel.tsx` + `OilTrackerPanel.tsx`)
- **Interactive Top-Down Vector Lorry (`LorryVectorSvg.tsx`):** Supports **10W** (1 Steer + 2 Dual = 10), **12W** (2 Steer + 2 Dual = 12), **14W** (1 Steer + 3 Dual = 14), **14W-Lift** (2 Steer + 2 Dual + 1 Lift = 14), and **16W** (2 Steer + 3 Dual = 16).
- **Bay Controls:** `Pair Mode` / `Single Tire`, `Focus ON/OFF` (`1.48×` desktop / `1.32×` mobile axle zoom), `Full View` reset, and `Auto Scan` tour (`2.7s` per position).
- **Tire Diagnostics & Inspector:** Spotlight, radar ring, vertical laser scan, rolling tread, animated leader pill (`ORIGINAL / RETREADED` + km), radial wear gauge, editable target lifespan (`65,000 km` Original / `40,000 km` Retreaded defaults), split inner/outer detection, Position History, and **Log Replacement** modal.
- **Mobile Sheet (`MobileBottomSheet.tsx`):** On `< 1024px`, tapping a tire opens a spring bottom sheet (`max-h-[52vh]`) while keeping the focused axle visible above and temporarily hiding `GlassTabBar` + duplicate inline inspector.
- **2×2 Oil & Grease Grid:** Tracks **Engine Oil** (`80,000 km`), **Crown Oil** (`1,00,000 km`), **Gearbox Oil** (`1,00,000 km`), and **Wheel Hub Grease** (`50,000 km`) with editable intervals, inline **Log Service**, and expandable history.

### Screen 3: Insights (`src/components/screens/InsightsScreen.tsx`)
- **Fleet Efficiency KPIs:** Fleet Fuel Average (`km/L`), Total Distance, Total Diesel (`L`), and Most Efficient Lorry.
- **Interactive SVG Mileage Trend Graph:** Plots up to the last 12 trips chronologically; hovering or clicking any dot opens `TripDetailModal`.
- **Mileage by Axle Configuration:** Compares weighted `km/L` across `10W`, `12W`, `14W`, and `16W` lorries.
- **Original vs. Retreaded Tire Life:** Calculates real average `total_km_run` from `tire_history` records plus longest-lasting archived tire.
- **Route Benchmark Performance & Driver Rankings:** Shows actual `km/L` vs. Route Master target (`+/-` variance) and ranked driver fuel bars.

### Screen 4: Trips (`DieselTripMasterPanel.tsx` + `TripDetailModal.tsx`)
- **Summary Strip & Breakdowns:** Handover trip count, distance, diesel (`L`), `km/L`, Efficiency by Lorry, Efficiency by Route, and Driver-Wise Mileage Comparison.
- **Search & Filters:** Deferred search (`useDeferredValue`) across lorry reg, driver, route, and notes; scope toggle (`All Lorries` / `Current Lorry`); Driver and Route dropdowns; progressive row slicing (`20` rows + `Show More`).
- **Trip Handover Details Modal:** Click any trip row to inspect `Start → Closing Odo`, distance, diesel, actual `km/L`, route target comparison, driver phone, date, and handover notes.

### Screen 5: Masters (`src/components/masters/MastersPanel.tsx`)
- **Route Master:** Add, edit, and delete round-trip corridors with approx distance and target `km/L` benchmark.
- **Driver Master:** Add and edit drivers (`name`, `phone`) with trip counts, diesel used, distance, and `km/L`.
- **Lorry Master:** Cross-fleet matrix of all lorries; clicking a row switches to that truck in **Chassis**.

---

## 4. Database Schema (PostgreSQL / Supabase Ready)

The frontend state (`FleetState` in `src/types/fleet.ts`) maps directly to **7 normalized tables** (strictly maintenance & mileage; no billing/invoicing tables):

### 1. `vehicles`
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
```sql
CREATE TABLE routes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,                       -- e.g. 'Namakkal → Delhi → Madurai → Namakkal'
  approx_distance_km INTEGER NOT NULL CHECK (approx_distance_km > 0),
  target_mileage_kml NUMERIC(5,2) NOT NULL CHECK (target_mileage_kml > 0)
);
```

### 3. `drivers` *(Driver Master)*
```sql
CREATE TABLE drivers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL
);
```

### 4. `trips` *(Diesel & Trip Handover Register)*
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

## 5. Action → Database Impact Matrix

| User Action (UI Trigger) | Store Function (`useFleetStore.tsx`) | Tables Mutated (Write Operations) | Reactive Downstream Updates (Read Calculations) |
| :--- | :--- | :--- | :--- |
| **Log Handover Trip** (Home Quick Tile / Trips → `QuickTripModal`) | `logTrip(input)` | **INSERT** `trips`<br>**INSERT** `drivers` *(if "Add New" driver used)*<br>**UPDATE** `vehicles` (`current_odometer = MAX(current_odometer, end_odo)`, `active_route`) | Increases `kmRun` and `% used` on **all** `tire_positions` and **all 4** `oil_services` for that lorry; updates Home Needs Action, Insights trend/averages, Diesel Master totals, Route averages, and Driver Leaderboard |
| **Log Tire Replacement** (`TireInspectorPanel` / Home Quick Tile → `TireReplacementModal`) | `replaceTires(input)` | **INSERT** `tire_history` (1 row in Single Mode, 2 rows in Pair Mode)<br>**UPDATE** `tire_positions` (`tire_type`, `brand`, `fitted_odo`, `fitted_date`, `target_km`) | Resets selected tire(s) counter to `0 km` (`Good`), updates Insights durability stats, clears Needs Action & chassis alert badge |
| **Edit Tire Target Lifespan** (`TireInspectorPanel` inline edit) | `updateTireTarget(ids, targetKm)` | **UPDATE** `tire_positions` (`target_km`) | Recalculates `% used`, `remainingKm`, and health status (`<70%` / `70–90%` / `>90%`) |
| **Log Oil / Grease Service** (`OilTrackerPanel` or Home Quick Tile → `QuickOilModal`) | `logOilService(input)` | **UPDATE** `oil_services` (`last_changed_odo`, `last_changed_date`)<br>**INSERT** `oil_service_history` (prepended to `history[]`) | Resets that fluid's `kmRun` bar to `0 km` (`Good`), updates Hero `Next Oil / Grease` & Needs Action |
| **Edit Oil / Grease Interval** (`OilTrackerPanel` inline edit) | `updateOilInterval(id, intervalKm)` | **UPDATE** `oil_services` (`interval_km`) | Recalculates `% used`, `remainingKm`, and alert status |
| **Add New Lorry** (Home Quick Tile / Lorry Master → `VehicleConfigModal`) | `addVehicle(input)` | **INSERT** `vehicles`<br>**INSERT** `tire_positions` (`10`/`12`/`14`/`16` slots)<br>**INSERT** `oil_services` (4 default intervals) | Adds truck pill to Home/Top bar and row to Lorry Master matrix |
| **Change Wheel Layout** (Top bar gear → `VehicleConfigModal`) | `updateVehicle(id, patch)` | **UPDATE** `vehicles`<br>**RECONCILE** `tire_positions` (preserves matching axles, initializes newly added axles at `current_odometer`) | Morphs `LorryVectorSvg` chassis rails and axle count smoothly |
| **Add / Edit / Delete Route** (`MastersPanel` → Route Master) | `addRoute`, `updateRoute`, `deleteRoute` | **INSERT / UPDATE / DELETE** `routes` | Updates `QuickTripModal` route dropdown, Insights Route Benchmark, and Needs Action low-mileage checks |
| **Add / Edit Driver** (`MastersPanel` → Driver Master) | `addDriver`, `updateDriver` | **INSERT / UPDATE** `drivers` | Updates Driver picker in `QuickTripModal` and Driver Leaderboard |

---

## 6. Exact Calculation Formulas & Safety Guards (`src/utils/telemetry.ts`)

1. **Tire Distance, Wear % & Health:**
   - `kmRun = Math.max(0, vehicle.current_odometer - tire.fitted_odo)`
   - `percentUsed = Math.max(0, Math.round((kmRun / Math.max(1, tire.target_km)) * 1000) / 10)`
   - `remainingKm = Math.max(0, tire.target_km - kmRun)`
   - Thresholds (`getHealthStatus`): `< 70%` → **Good**, `70%–90%` (`>= 70 && <= 90`) → **Due Soon**, `> 90%` → **Change Now**.
2. **Pair Mode Aggregation (`computePairTelemetry`):**
   - Dual rear wheels share `pair_id`. Computes telemetry for both `outer` and `inner` tires and surfaces the **higher `% used`** tire as the pair's active status so an overdue inner tire is never masked. Flags `hasSplitWear = true` when `fitted_odo`, `tire_type`, or `target_km` differ.
3. **Oil & Grease Intervals (`computeOilTelemetry`):**
   - `kmRun = Math.max(0, vehicle.current_odometer - service.last_changed_odo)`
   - `percentUsed = Math.max(0, Math.round((kmRun / Math.max(1, service.interval_km)) * 1000) / 10)`
   - `remainingKm = Math.max(0, service.interval_km - kmRun)`
   - Thresholds: `< 70%` → **Good**, `70%–90%` → **Service Soon**, `> 90%` → **Overdue**.
4. **Per-Trip Fuel Mileage (`logTrip`):**
   - Guards `start_odo >= 0`, `end_odo > start_odo`, `diesel_liters > 0`, non-empty `route`, valid driver.
   - `distance_km = end_odo - start_odo`
   - `avg_mileage = distance_km / diesel_liters` (`km/L`).
5. **Weighted Fleet, Driver & Route Averages:**
   - `avgMileage = sum(distance_km) / sum(diesel_liters)` (guarded against `0` total diesel).
6. **Route Benchmark Variance (`computeTripBenchmarkStatus`):**
   - `delta = trip.avg_mileage - route.target_mileage_kml`
   - `delta >= +0.08` → `above` (`+X.XX above target`)
   - `delta <= -0.15` → `low` (`-X.XX below target`, also triggers Home → Needs Action)
   - `-0.15 < delta < +0.08` → `on_target` (`On Route Target`).
7. **Original vs. Retreaded Durability (`InsightsScreen.tsx`):**
   - Averages `total_km_run` across removed records in `tire_history` grouped by `tire_type` (`Original` vs. `Retreaded`), and surfaces the single longest-lasting archived tire.

---

## 7. Performance Optimizations (60 FPS)

- **Component Memoization:** `React.memo` on `TireUnit`, `LorryVectorSvg`, `OilTrackerPanel`, `DieselTripMasterPanel`, and `MastersPanel`; `useMemo` derived fleet summaries & stats keyed strictly by entity arrays.
- **GPU-Only Animations:** Camera pan/zoom uses `transform` (`scale`, `x`, `y`) with `will-change-transform`, progress bars animate `scaleX` (`transform-origin: left`), and `layoutId` handles tab/pill transitions without layout thrashing.
- **Non-Blocking Filtering & Modals:** `useDeferredValue` on search inside `DieselTripMasterPanel`, progressive row slicing (`20` rows + `Show More`), debounced `localStorage` writes (`150ms`), and conditionally mounted modals (`QuickTripModal`, `QuickOilModal`, `TireReplacementModal`, `VehicleConfigModal`, `TripDetailModal`).

---

## 8. Recent UI/UX & Theme Architecture Log (2026-12-09)

### 8.1 Theme Pair: Glacier Cyan (Light Default) + Obsidian Cyan (Dark)
- **Light (`Glacier Cyan`, Default):** Ice-mist canvas (`#F1F7FA`), frosted white surfaces (`#FFFFFF` / `rgba(255,255,255,0.84)`), deep Arctic Slate ink (`#0B1922`), Ocean Cyan hero gradient (`#0D2231 → #0284C7`), and Sky Cyan accents (`#0284C7` / `#0369A1`).
- **Dark (`Obsidian Cyan`):** Deep titanium canvas (`#0B1016`), smoked slate surfaces (`#161E29` / `rgba(22,30,41,0.84)`), Ice Cyan accents (`#38BDF8` / `#7DD3FC`), and deep Ocean Slate hero (`#132238 → #0C4A6E`).
- **Dual-Scheme Preference (`light` | `dark` | `system`):** Persisted via AsyncStorage (`axlepulse_mobile_theme_v2`) in Mobile ([ThemeProvider.tsx](file:///d:/Projects/Truck/mobile/src/ui/theme/ThemeProvider.tsx)) and `localStorage` (`axle_pulse_theme_v2`) in Web ([useTheme.tsx](file:///d:/Projects/Truck/src/store/useTheme.tsx)).

### 8.2 Two-Tier Navigation & Unified Management Architecture
- **4-Tab Floating `GlassTabBar`:** Simplified everyday navigation to **`Home` · `Manage` · `Trips` · `Insights`** in both [GlassTabBar.tsx](file:///d:/Projects/Truck/mobile/src/components/shell/GlassTabBar.tsx) and [GlassTabBar.tsx](file:///d:/Projects/Truck/src/components/layout/GlassTabBar.tsx).
- **Unified `Manage` Workspace Split:** Consolidated tyre/chassis inspection and oil/grease intervals under **Management** (`chassis.tsx` on Mobile, `activeTab === 'manage'` in Web [App.tsx](file:///d:/Projects/Truck/src/App.tsx)) with a 2-option segmented switcher for **`Tyre Management`** vs. **`Oil & Grease`** plus quick lorry switcher pills.
- **Scrollable Borewise-Style Top Row (`ScrollHeader`):** Removed sticky top header chrome; `☰` MenuButton + Date/Greeting (or vehicle/section label) now live inside the scrollable viewport ([ScrollHeader.tsx](file:///d:/Projects/Truck/mobile/src/components/shell/ScrollHeader.tsx), [ScrollHeader.tsx](file:///d:/Projects/Truck/src/components/layout/ScrollHeader.tsx)) and scroll off screen with content.
- **Left Slide-Out Side Menu Drawer (`☰`):** Added [SideMenuDrawer.tsx](file:///d:/Projects/Truck/mobile/src/components/shell/SideMenuDrawer.tsx) + [useShell.tsx](file:///d:/Projects/Truck/mobile/src/store/useShell.tsx) (Mobile) and [SideMenuDrawer.tsx](file:///d:/Projects/Truck/src/components/layout/SideMenuDrawer.tsx) (Web) with grouped shortcuts:
  - **Overview:** `Home`, `Insights`
  - **Quick Navigation:** Direct separate shortcuts to **`Tyre Management`** and **`Oil & Grease`**, plus **`Trips & Diesel`**
  - **Masters:** `Lorries (10W–16W)`, `Routes & km/L Goals`, `Drivers`, and **`Tyre History Archive`**
  - **App:** **`Master Settings`**

### 8.3 Owner-First `Truck at glance` Home & `Master Settings` Customization
- **Home Screen (`Truck at glance`):** Displays configurable cards ([index.tsx](file:///d:/Projects/Truck/mobile/src/app/(tabs)/index.tsx), [HomeScreen.tsx](file:///d:/Projects/Truck/src/components/screens/HomeScreen.tsx)):
  1. `heroMileage` — Fleet Efficiency (`km/L`), `On Trip · Service Bay` badge, Total Distance, Diesel (`L`), and `Tyre · Oil` alert counts
  2. `quickActions` — 3 uniform one-tap tiles (`Log Trip`, `Chassis`, `Insights`)
  3. `fleetLorries` — Fleet Lorries matrix (`reg_number`, wheel badge, odometer, `km/L`, `Trip`/`Bay`/`Idle` status)
  4. `needsAction` — Prioritized fleet action items (`Top 3` + `See all`)
  5. `lastHandover` — Latest completed trip summary strip
- **Home Section Persistence (`homeSectionsStore`):** Implemented `useSyncExternalStore` + AsyncStorage/localStorage stores ([homeSectionsStore.ts](file:///d:/Projects/Truck/mobile/src/store/homeSectionsStore.ts), [homeSectionsStore.ts](file:///d:/Projects/Truck/src/store/homeSectionsStore.ts)) controlled exclusively from **`Master Settings`** inside the Side Menu ([settings.tsx](file:///d:/Projects/Truck/mobile/src/app/(tabs)/settings.tsx), [MasterSettingsScreen.tsx](file:///d:/Projects/Truck/src/components/screens/MasterSettingsScreen.tsx))—keeping Home free of any customize button.

### 8.4 Verification Snapshot (2026-12-09)
- **Web Build:** `pnpm run build` (`tsc -b && vite build`, 2,680 modules) — Passed.
- **Web Unit Tests:** `pnpm test` (`vitest run`, 7/7 tests in `src/utils/telemetry.test.ts`) — Passed.
- **Mobile TypeScript Check:** `npm --prefix d:\Projects\Truck\mobile run typecheck` (`tsc --noEmit`) — Passed.
- **Mobile Android Expo Bundle:** `npx expo export --platform android --output-dir dist-verify` (`EXPO_NO_TELEMETRY=1`, 1,813 modules, `4.4MB` `.hbc`) — Passed.

## 9. AxlePulse UI prototype — Version 20

**Design preview only.** Keep this snapshot intact. Future implementation will use a separate folder.

[Open the interactive preview](prototypes/v20/index.html) · [Original prototype fragment](prototypes/v20/axlepulse.fragment.html)

Open `prototypes/v20/index.html` directly in a browser. It starts on Manage with sample data and does not write fleet records.

- **Home** highlights completed trips, lorries on trips, idle lorries, vehicles in service and maintenance priorities. Average fleet mileage moves to Insights.
- **Appearance and motion** retain frosted glass, arctic blue and petrol colours, light and dark themes, sliding navigation, spring transitions and reduced-motion support.
- **Chassis** shows a detailed cab, frame, driveshaft, axles and treaded tyres for 10W, 12W, 14W and 16W layouts.
- **Pair mode** selects both tyres on one side of a dual axle and shows the most worn tyre's readings. Steer tyres remain individually selectable.
- **Single mode** lets the owner tap either tyre directly or use the Inner and Outer buttons. The selected tyre has its own highlight, wear status, distance run and remaining kilometres. Inner always means closest to the centre of the chassis.

### Verification before implementation

The prototype selection checks covered all 52 tyre positions across the four sample layouts and switching back to Pair mode. For implementation, verify both sides of each axle, the 14W lift layout and that a single replacement updates and archives only the selected tyre.

## 10. Version 21 completed trips

[Interactive design reference](prototypes/v21/index.html)

On web and mobile, completing a trip and opening a history row both show the saved trip in a read-only preview. The pencil opens the closing odometer and diesel readings. Save recalculates distance and mileage. Cancel discards the draft. Done opens the register after completion or returns to the previous screen for a trip opened from history.

A client-generated trip ID links the original handover to any offline corrections. The sync queue retains edits in order for each trip. The current vehicle odometer never decreases when correcting an older reading. Supabase allows owners and managers to edit completed trips.

Apply outstanding migrations through [0006](backend/supabase/migrations/0006_completed_trip_edits.sql) before deploying the updated clients. See [backend setup](backend/README.md) for migration order.
