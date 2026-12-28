# AxlePulse Fleet Telemetry — Backend Implementation, API Contracts & Verification Log

**Date:** 2026-12-10  
**Scope:** Strictly Heavy Commercial Lorry Maintenance, Fuel Mileage (`km/L`), Tyre Lifecycle (`Original` | `Retreaded`, Pair vs Single), and Oil & Grease Intervals (`en-IN` formatting). **Zero billing, invoicing, or accounting features.**

---

## 1. Implemented Architecture & File Inventory

### A. Supabase / PostgreSQL Layer (`backend/supabase/`)
| File | Purpose |
| :--- | :--- |
| [0001_schema.sql](file:///d:/Projects/Truck/backend/supabase/migrations/0001_schema.sql) | 12 core tables (`organizations`, `org_members`, `user_preferences`, `vehicles`, `routes`, `drivers`, `trips`, `tire_positions`, `tire_history`, `oil_services`, `oil_service_history`, `sync_mutations`), generated `distance_km` & `avg_mileage`, `CHECK` constraints, indexes |
| [0002_rls.sql](file:///d:/Projects/Truck/backend/supabase/migrations/0002_rls.sql) | Multi-tenant helpers (`is_org_member`, `has_org_role`), RLS policies across all business tables, least-privilege grants (no client hard `DELETE`) |
| [0003_rpcs.sql](file:///d:/Projects/Truck/backend/supabase/migrations/0003_rpcs.sql) | `fn_provision_vehicle_slots`, `rpc_log_handover_trip`, `rpc_replace_tires`, `rpc_log_oil_service`, `rpc_add_or_update_vehicle` with idempotency & `GREATEST()` monotonic odometer updates |
| [0004_seed_namakkal_fleet.sql](file:///d:/Projects/Truck/backend/supabase/migrations/0004_seed_namakkal_fleet.sql) | Idempotent seed for Namakkal Bulk Logistics (4 lorries `10W`/`12W`/`14W`/`16W`, 4 routes, 4 drivers, 8 trips, 52 tyres, oil intervals) |
| [fleet-alert-digest/index.ts](file:///d:/Projects/Truck/backend/supabase/functions/fleet-alert-digest/index.ts) | Edge Function aggregating warning (`>= 70%`) and critical (`> 90%`) tyre & oil items |
| [fleet-json-backup/index.ts](file:///d:/Projects/Truck/backend/supabase/functions/fleet-json-backup/index.ts) | Edge Function exporting full maintenance & mileage snapshot JSON |

### B. Executable Local Node HTTP API Server (`backend/src/`)
Runs directly on Node.js (`>= 20`) with zero external dependencies (`npm --prefix backend start` -> `http://127.0.0.1:4010`):
- [telemetryEngine.mjs](file:///d:/Projects/Truck/backend/src/telemetryEngine.mjs): Exact shared axle slot provisioning (`10`, `12`, `14`, `14_lift`, `16`), tyre telemetry, oil telemetry, driver stats, route variance stats, alert digest, and tyre lifecycle breakdown.
- [validation.mjs](file:///d:/Projects/Truck/backend/src/validation.mjs): Input validation & structured `ApiError` HTTP codes (`400`, `404`, `409`).
- [storage.mjs](file:///d:/Projects/Truck/backend/src/storage.mjs): Atomic `.tmp -> rename` JSON snapshot + `sync_mutations` idempotency ledger + `request_logs` persistence.
- [fleetService.mjs](file:///d:/Projects/Truck/backend/src/fleetService.mjs): Transactional domain service backing every screen action and offline batch replay.
- [server.mjs](file:///d:/Projects/Truck/backend/src/server.mjs): HTTP REST router with CORS, `Idempotency-Key` support, `X-Client-Platform` tracking, and request audit logging.
- [index.mjs](file:///d:/Projects/Truck/backend/src/index.mjs): CLI server entry point (`PORT=4010`, `HOST=127.0.0.1`).

### C. Web & Mobile Local-First Sync Adapters (`src/api/` & `mobile/src/api/`)
- Web: [src/api/fleetApi.ts](file:///d:/Projects/Truck/src/api/fleetApi.ts), wired into [src/store/useFleetStore.tsx](file:///d:/Projects/Truck/src/store/useFleetStore.tsx), [src/store/homeSectionsStore.ts](file:///d:/Projects/Truck/src/store/homeSectionsStore.ts), and [src/store/useTheme.tsx](file:///d:/Projects/Truck/src/store/useTheme.tsx).
- Mobile: [mobile/src/api/fleetApi.ts](file:///d:/Projects/Truck/mobile/src/api/fleetApi.ts), wired into [mobile/src/store/useFleetStore.tsx](file:///d:/Projects/Truck/mobile/src/store/useFleetStore.tsx), [mobile/src/store/homeSectionsStore.ts](file:///d:/Projects/Truck/mobile/src/store/homeSectionsStore.ts), and [mobile/src/ui/theme/ThemeProvider.tsx](file:///d:/Projects/Truck/mobile/src/ui/theme/ThemeProvider.tsx).
- The clients persist edits in a scoped queue before sending them to the Node batch endpoint or Supabase. Pending edits prevent snapshot replacement. See [upgrade notes](FLEET_FIX_REPORT.md) for replay, migration and legacy cache handling.

---

## 2. Screen-to-API Contract Matrix (All Screens & Actions)

### Standard Headers & Error Envelope
- **Optional Request Headers:** `Idempotency-Key: <client_mutation_id>`, `X-Client-Platform: web | mobile`
- **Error Response Envelope (`400`, `404`, `409`, `500`):**
```json
{
  "ok": false,
  "error": {
    "code": "INVALID_ODOMETER_RANGE",
    "message": "Closing odometer must be greater than starting odometer."
  }
}
```

---

### Screen 1: System Health, Home Hydration (`Truck at glance`), Backup & Demo Reset

| Screen / Action | Method & Path | Request Body / Query | Response (`200`) |
| :--- | :--- | :--- | :--- |
| Service health probe | `GET /health` | — | `{ ok: true, service: "axlepulse-fleet-api", version: "1.0.0", uptime_sec, persistence, counts: { vehicles, routes, drivers, trips, tire_positions, tire_history, oil_services } }` |
| Initial app hydration (`Home`, `Manage`, `Trips`, `Insights`, `Masters`, `Master Settings`) | `GET /api/fleet/snapshot` | — | `{ ok: true, data: FleetState, preferences: { theme_mode, home_sections }, meta: { schema_version, server_time, mutation_count } }` |
| Full owner backup export | `GET /api/backup/export` | — | `{ ok: true, exported_at, schema_version: "axlepulse.v1", fleet: FleetState, preferences }` |
| Reset demo seed data | `POST /api/reset-demo` | — | `{ ok: true, data: FleetState, preferences }` |
| Request audit trail | `GET /api/logs/requests?limit=50` | `limit` (1..250) | `{ ok: true, logs: [{ timestamp, method, path, status, duration_ms, action, platform }] }` |

---

### Screen 2: Masters → Lorries & Chassis Config (`VehicleConfigModal`)

| Action | Method & Path | Request Payload | Success Response & Business Rules | Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| List lorries + alert counts | `GET /api/vehicles` | — | `200`: `{ ok: true, vehicles: [{ ...Vehicle, tire_count, tire_alert_count, oil_alert_count }] }` | — |
| Add lorry (`10`, `12`, `14`, `14_lift`, `16`) | `POST /api/vehicles` | `{ id?, reg_number, wheel_config, current_odometer, active_route, status, model_name?, client_mutation_id? }` | `201`: Auto-provisions all 10/12/14/16 `tire_positions` & 4 `oil_services`. Returns `{ ok: true, vehicle, tire_positions, oil_services }` | `400 INVALID_WHEEL_CONFIG`, `400 INVALID_STATUS`, `409 DUPLICATE_REG_NUMBER` |
| Edit lorry / morph axle layout | `PATCH /api/vehicles/:id` | `{ reg_number?, wheel_config?, current_odometer?, active_route?, status?, model_name?, allow_odo_Correction? }` | `200`: Reconciles tyre positions if `wheel_config` changes. Returns `{ ok: true, vehicle, tire_positions }` | `404 VEHICLE_NOT_FOUND`, `409 DUPLICATE_REG_NUMBER`, `400 MONOTONIC_ODOMETER_VIOLATION` |

---

### Screen 3: Masters → Routes & Drivers

| Action | Method & Path | Request Payload | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| List routes | `GET /api/routes` | — | `200`: `{ ok: true, routes: RouteMaster[] }` | — |
| Add route | `POST /api/routes` | `{ id?, name, approx_distance_km, target_mileage_kml }` | `201`: `{ ok: true, route }` | `400 REQUIRED_FIELD`, `409 DUPLICATE_ROUTE` |
| Update route | `PATCH /api/routes/:id` | `{ name, approx_distance_km, target_mileage_kml }` | `200`: `{ ok: true, route }` | `404 ROUTE_NOT_FOUND`, `409 DUPLICATE_ROUTE` |
| Delete route | `DELETE /api/routes/:id` | — | `200`: `{ ok: true, deleted, routes }` | `404 ROUTE_NOT_FOUND` |
| List drivers | `GET /api/drivers` | — | `200`: `{ ok: true, drivers: Driver[] }` | — |
| Add driver | `POST /api/drivers` | `{ id?, name, phone? }` | `201`: `{ ok: true, driver }` | `400 REQUIRED_FIELD` |
| Update driver | `PATCH /api/drivers/:id` | `{ name, phone }` | `200`: `{ ok: true, driver }` | `404 DRIVER_NOT_FOUND` |

---

### Screen 4: Trips & Handover Entry (`QuickTripModal`, `TripDetailModal`)

| Action | Method & Path | Request Payload | Success Response & Downstream Side-Effects | Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| List handover trips | `GET /api/trips` | Optional `?vehicle_id=&driver_id=&route_id=` | `200`: `{ ok: true, trips: Trip[] }` | — |
| Log round-trip handover | `POST /api/trips/handover` | `{ trip_id?, vehicle_id, driver_id?, new_driver_name?, new_driver_phone?, route_id?, route, start_odo, end_odo, diesel_liters, completed_at, notes?, client_mutation_id? }` | `201` (`200` if `idempotent_replay: true`): Computes `distance_km = end_odo - start_odo` and `avg_mileage = distance_km / diesel_liters`, creates driver if inline, bumps `vehicle.current_odometer = max(current_odometer, end_odo)` & `active_route` so all tyres/oils advance automatically. | `400 INVALID_ODOMETER_RANGE`, `400 MUST_BE_POSITIVE`, `400 DRIVER_REQUIRED`, `404 VEHICLE_NOT_FOUND`, `404 DRIVER_NOT_FOUND` |
| Correct completed trip | `PATCH /api/trips/:id` | `{ end_odo, diesel_liters, client_mutation_id? }` | `200` returns the updated trip and vehicle. The vehicle retains its highest recorded odometer. | `400 INVALID_ODOMETER_RANGE`, `404 TRIP_NOT_FOUND`, `409 TRIP_OVERLAP` |

---

### Screen 5: Manage → Tyre Management, `TireReplacementModal` & Masters → Tyre History

| Action | Method & Path | Request Payload / Query | Success Response & Side-Effects | Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| Get live tyres + telemetry | `GET /api/tires` | Optional `?vehicle_id=` | `200`: `{ ok: true, tires: [{ ...TirePosition, telemetry: { kmRun, targetKm, percentUsed, remainingKm, health } }] }` | — |
| Replace tyre (Single or Pair) | `POST /api/tires/replace` | `{ vehicleId, positionIds: string[], tire_type: "Original" \| "Retreaded", brand, fitted_odo, fitted_date, target_km, client_mutation_id? }` | `200`: Archives removed tyre(s) into `tire_history` (`removed_odo = max(fitted_odo, prev.fitted_odo)`, `total_km_run`), resets slot counter to `0 km` (`health: "healthy"`), bumps vehicle odo if higher | `400 POSITIONS_REQUIRED`, `400 INVALID_TIRE_TYPE`, `404 TIRE_POSITION_NOT_FOUND` |
| Edit tyre target km | `PATCH /api/tires/target` | `{ positionIds: string[], target_km }` | `200`: `{ ok: true, updated_positions }` | `400 POSITIONS_REQUIRED`, `404 TIRE_POSITION_NOT_FOUND` |
| Query tyre archive | `GET /api/tires/history` | Optional `?vehicle_id=&position_id=` | `200`: `{ ok: true, history: TireHistoryRecord[] }` | — |

---

### Screen 6: Manage → Oil & Grease & `QuickOilModal`

| Action | Method & Path | Request Payload / Query | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| Get oil intervals + telemetry | `GET /api/oils` | Optional `?vehicle_id=` | `200`: `{ ok: true, oil_services: [{ ...OilService, telemetry: { kmRun, intervalKm, percentUsed, remainingKm, health } }] }` | — |
| Log oil/grease service | `POST /api/oils/service` | `{ serviceId, changed_odo, changed_date, brand_note?, client_mutation_id? }` | `200`: Prepends `OilServiceRecord` to `history`, resets `last_changed_odo` & `last_changed_date`, bumps vehicle odometer if higher | `404 OIL_SERVICE_NOT_FOUND`, `400 INVALID_DATE` |
| Update oil interval km | `PATCH /api/oils/:id/interval` | `{ interval_km }` (>= 1000) | `200`: `{ ok: true, service }` | `400 OUT_OF_RANGE`, `404 OIL_SERVICE_NOT_FOUND` |

---

### Screen 7: Insights Tab, Master Settings & Offline Batch Sync

| Action | Method & Path | Request Payload / Query | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| Fleet/Truck Insights summary | `GET /api/insights/summary` | Optional `?vehicle_id=` | `200`: `{ ok: true, summary: { total_km_logged, total_diesel_liters, fleet_avg_mileage_kml, critical_alert_count, warning_alert_count, alerts, driver_stats, route_stats, tire_lifecycle_summary } }` | `404 VEHICLE_NOT_FOUND` |
| Read Master Settings prefs | `GET /api/preferences` | — | `200`: `{ ok: true, preferences: { theme_mode, home_sections } }` | — |
| Save Master Settings prefs | `PATCH /api/preferences` | `{ theme_mode?, home_sections?: { heroMileage?, quickActions?, fleetLorries?, needsAction?, lastHandover? } }` | `200`: `{ ok: true, preferences }` | `400 INVALID_THEME_MODE` |
| Flush queued offline mutations | `POST /api/sync/batch` | `{ mutations: [{ client_mutation_id, action_type, payload }] }` | `200`: `{ ok: true, receipts: [{ client_mutation_id, action_type, ok, data?, error? }], snapshot }` | `400 INVALID_BATCH` |

---

## 3. Verified Execution & Test Logs (2026-12-10)

| Check | Command | Scope & Outcome |
| :--- | :--- | :--- |
| **Backend API & E2E Suite** | `node --test d:\Projects\Truck\backend\tests\api.e2e.mjs` | **7 / 7 suites passed (0 failed, 0 skipped)** in 338.5ms — tested `/health`, `/api/fleet/snapshot`, 14_lift onboarding, duplicate reg `409`, monotonic odo `400`, 10W↔14W morph, routes/drivers CRUD, handover trip validation & `+4,200 km` downstream tyre sync, `Idempotency-Key` replay, tyre pair replace + archive history + target km, oil service log + interval update, insights summary, preferences persistence across server restart, batch sync, and reset-demo. |
| **Live Server HTTP Process Probe** | Live `node backend/src/index.mjs` on port `4019` with temp JSON DB | Exited `0`: `GET /health` (`200`, `4` vehicles), `POST /api/trips/handover` (`201`, `TRIP_DIST=3000`, `AVG_KML=4`, `NEW_ODO=251600`), `GET /api/insights/summary?vehicle_id=veh-tn28-4521` (`200`, `INSIGHTS_TRIPS=4`, `ALERTS=8`), `GET /api/logs/requests` (`LOG_COUNT=3`). |
| **Web Unit + API Integration Tests** | `pnpm test` (`vitest run`) | **2 / 2 files, 9 / 9 tests passed** (`src/utils/telemetry.test.ts` 7/7 + `src/api/fleetApi.test.ts` 2/2 including offline outbox queuing + `/api/sync/batch` flush). |
| **Web Production Build & Typecheck** | `pnpm run build` (`tsc -b && vite build`) | Exited `0` — 2,681 modules transformed in 924ms (`dist/assets/index-B1WMFzob.js` 559.86 kB). |
| **Mobile TypeScript Check** | `npm --prefix d:\Projects\Truck\mobile run typecheck` | Exited `0` — `tsc --noEmit` reported zero errors. |
| **Mobile Expo Android Bundle** | `npx expo export --platform android --output-dir dist-verify` | Exited `0` — `1,815 modules` bundled in `12,168ms` (`_expo/static/js/android/entry-*.hbc` 4.4MB; temporary `dist-verify` cleaned up). |
