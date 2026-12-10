# AxlePulse Fleet Backend

Domain-pure heavy commercial lorry maintenance, fuel mileage (`km/L`), tyre lifecycle (`Original` | `Retreaded`, Pair vs Single), and oil/grease interval backend. Zero billing, invoicing, or accounting features.

## Layout

```text
backend/
├─ package.json                         # Node 24+ scripts (`start`, `test`, `verify:all`)
├─ README.md                            # This guide
├─ supabase/
│  ├─ migrations/
│  │  ├─ 0001_schema.sql                # 12 tables, constraints, monotonic & check rules, indexes
│  │  ├─ 0002_rls.sql                   # Multi-tenant RLS policies & least-privilege grants
│  │  ├─ 0003_rpcs.sql                  # Atomic RPCs (trip handover, tyre replacement, oil service, vehicle/target/interval)
│  │  └─ 0004_seed_namakkal_fleet.sql    # Sample Namakkal fleet seed (4 lorries, routes, drivers, trips, tyres, oils)
│  └─ functions/
│     ├─ fleet-alert-digest/index.ts    # Daily 07:00 IST tyre (>70%) & oil (>70%) overdue digest
│     └─ fleet-json-backup/index.ts     # Full JSON snapshot export for owner backup
├─ src/                                 # Executable local REST/RPC-compatible API server (zero external deps)
│  ├─ types.mjs                         # JSDoc domain contracts aligned with frontend & Postgres
│  ├─ telemetryEngine.mjs               # Wheel-config slot generation, tyre/oil/driver/route/insights telemetry
│  ├─ validation.mjs                    # Strict request validation + error codes matching SQL constraints
│  ├─ seedData.mjs                      # Canonical Namakkal fleet seed
│  ├─ storage.mjs                       # Atomic JSON snapshot + idempotent mutation ledger persistence
│  ├─ fleetService.mjs                  # Transactional domain service (atomic trip, tyre, oil, vehicle, master ops)
│  ├─ server.mjs                        # HTTP router, CORS, request/response audit logger
│  └─ index.mjs                         # CLI entrypoint (default port 4010)
└─ tests/
   └─ api.e2e.test.mjs                  # End-to-end API contract & all-screen/all-action integration suite
```

## Quick Start (Local Backend Server)

```bash
cd backend
node src/index.mjs        # Starts HTTP API on http://127.0.0.1:4010
node --test tests/api.e2e.test.mjs
```

## Supabase Deployment

Apply the files in `backend/supabase/migrations/` sequentially (`0001_schema.sql` through `0004_seed_namakkal_fleet.sql`) in the Supabase SQL Editor or via Supabase CLI, then deploy Edge Functions in `backend/supabase/functions/`.
