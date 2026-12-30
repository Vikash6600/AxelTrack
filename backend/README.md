# AxlePulse Fleet Backend

Domain-pure heavy commercial lorry maintenance, fuel mileage (`km/L`), tyre lifecycle (`Original` | `Retreaded`, Pair vs Single), and oil/grease interval backend. Zero billing, invoicing, or accounting features.

## Layout

```text
backend/
├─ package.json                         # Node 20+ scripts (`start`, `test`)
├─ README.md                            # This guide
├─ supabase/
│  ├─ migrations/
│  │  ├─ 0001_schema.sql                # 11 tables, constraints, monotonic & check rules, indexes
│  │  ├─ 0002_rls.sql                   # Multi-tenant RLS policies & least-privilege grants
│  │  ├─ 0003_rpcs.sql                  # Atomic RPCs (trip handover, tyre replacement, oil service, vehicle/target/interval)
│  │  ├─ 0004_seed_namakkal_fleet.sql    # Sample Namakkal fleet seed (4 lorries, routes, drivers, trips, tyres, oils)
│  │  ├─ 0005_fleet_sync.sql             # Scoped replay, inline driver IDs and oil onboarding
│  │  └─ 0006_completed_trip_edits.sql   # Stable trip IDs and atomic corrections
│  └─ functions/
│     ├─ fleet-alert-digest/index.ts    # Daily 07:00 IST tyre (>70%) & oil (>70%) overdue digest
│     └─ fleet-json-backup/index.ts     # Full JSON snapshot export for owner backup
├─ src/                                 # Executable local REST/RPC-compatible API server (zero external deps)
│  ├─ telemetryEngine.mjs               # Wheel-config slot generation, tyre/oil/driver/route/insights telemetry
│  ├─ validation.mjs                    # Strict request validation + error codes matching SQL constraints
│  ├─ seedData.mjs                      # Canonical Namakkal fleet seed
│  ├─ storage.mjs                       # Atomic JSON snapshot + idempotent mutation ledger persistence
│  ├─ fleetService.mjs                  # Transactional domain service (atomic trip, tyre, oil, vehicle, master ops)
│  ├─ server.mjs                        # HTTP router, CORS, request/response audit logger
│  └─ index.mjs                         # CLI entrypoint (default port 4010)
└─ tests/
   └─ api.e2e.mjs                  # End-to-end API contract & all-screen/all-action integration suite
```

## Quick Start (Local Backend Server)

```bash
cd backend
node src/index.mjs        # Starts HTTP API on http://127.0.0.1:4010
node --test tests/api.e2e.mjs
```

## Supabase Deployment

Apply the files in `backend/supabase/migrations/` sequentially (`0001_schema.sql` through `0006_completed_trip_edits.sql`, skipping the optional 0004 seed for production) in the Supabase SQL Editor or via Supabase CLI, then deploy Edge Functions in `backend/supabase/functions/`.

For an existing database, apply the outstanding migrations in order before updating clients. Version 0006 keeps the original handover arguments and adds an optional `p_trip_id` so a trip logged offline can be edited using its original ID. See [upgrade and recovery notes](../FLEET_FIX_REPORT.md).

If the local database cannot be parsed, startup stops. Keep the original file, check its permissions and restore a verified backup to a separate path. Set AXLEPULSE_DB_PATH to that file and verify the fleet before resuming edits.

## Completed trip corrections

`POST /api/trips/handover` accepts an optional `trip_id`. To correct a completed trip, send `PATCH /api/trips/:id` with a JSON body such as `{"end_odo":251100,"diesel_liters":625}`. The response includes the saved trip, its recalculated distance and mileage, and the vehicle. The same correction is available as a batch sync action named `UPDATE_TRIP` with `trip_id` and both readings in its payload. Use the same mutation ID when retrying a request.

The closing odometer must be a whole number above the start and may extend up to the start reading of the next trip for that lorry. Diesel must be at least 0.1 L. The vehicle retains its highest recorded odometer reading. Supabase owners and managers can make corrections through `rpc_update_trip`.
