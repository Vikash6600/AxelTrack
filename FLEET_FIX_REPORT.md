# AxlePulse fleet fixes and rollout

## Upgrade order

1. Back up the database and any devices with pending edits. For a Supabase installation already on 0003 or 0004, apply [0005_fleet_sync.sql](backend/supabase/migrations/0005_fleet_sync.sql) before upgrading the clients. The optional 0004 sample data is unnecessary in production. The new RPCs preserve existing oil readings.
2. Deploy the local Node service if used. Deploy both clients with their existing endpoint settings. The web environment in this checkout has placeholder Supabase values.
3. Verify a new inline driver, the next trip with that driver, and a reconnect in a staging fleet. The updated clients reserve a drv-prefixed trip mutation ID as the ID for an inline driver. Older RPCs generate a different ID.
4. For previously onboarded vehicles, compare service readings with actual records. The new baseline starts at the onboarding odometer. No historical readings were rewritten.

## Existing offline data

The original web keys were `axle_pulse_fleet_state_v2`, `axle_pulse_fleet_state_v1` and `axlepulse_web_outbox_v1`. Mobile used `axlepulse_mobile_fleet_v1` and `axlepulse_mobile_outbox_v1`. These entries do not identify the owning user or fleet. They remain in place and are excluded from automatic replay. Existing installations may initially show a fresh demo or require an online refresh.

Keep the original browser profile or app data intact. Before clearing storage or reinstalling, save a private copy of these entries. Match each pending record to a confirmed organization, vehicle registration, driver, service and date. Compare the server snapshot and mutation ledger before restoring missing records in the correct account. Resolve old inline driver IDs against the driver master first. Avoid copying the whole queue into a new account. If ownership cannot be established, retain the backup for investigation.

## Audit coverage

| Finding | Implementation |
|---|---|
| C01, C06 | Separate caches and queues for demo, server URL, or Supabase project, organization and user. A signed-in session can reuse its last membership on a transport failure. |
| C02, F07, F08 | Queue before sending, serialize writes, keep failed entries, continue independent changes, protect pending edits from refresh. Tap the header status to retry. Automatic retries run every minute while the app is active. |
| C03 | Stop on malformed or incomplete database files. Persist the snapshot and retry receipt together. |
| C04, C05 | Stable inline driver IDs and replay protection for master additions. Node batch updates also use mutation IDs. |
| F01–F04, F12 | Guard blank readings, odometer decreases and invalid calendar dates. Align oil initialization across clients and databases. |
| F05, F06 | Selecting a lorry refreshes the route and starting reading and resets closing reading, fuel, date, notes and validation errors. |
| F09–F11 | Preserve empty lists, choose the latest handover by date, and offer lorry creation when logging a trip with an empty fleet. |
| V01–V07 | Wrap route details and alert text, stack narrow form fields, protect the header icon, identify horizontal choices, pluralize status counts and use fleet-wide alert totals. |

## Verification

- Web and shared logic passed 12 tests. Node passed 12 tests, including persistence across restart and preservation of invalid files. Both TypeScript checks passed.
- Vite production build passed. The main bundle is about 804 kB minified and 224 kB compressed. Mobile lint passed with zero warnings. Expo exported Android and iOS Hermes bundles.
- An in-memory PostgreSQL run with a simulated Supabase identity applied all five migrations and checked onboarding, duplicate replay and subsequent driver reuse.
- Browser checks covered the web trip form at 320 pixels, main web tab navigation, Expo Web at 320 and 390 pixels, chassis display, form validation and lorry switching. In offline demo mode, a 2,500 km trip using 625 L produced 4.00 km/L. The driver and 251,100 km odometer survived reload.
- Live Supabase sign-in, production data, physical devices and signed native builds were outside these local checks. The earlier UI walkthrough is historical and was not repeated in full.
- npm reported seven dependency advisories during the mobile lint setup. No forced dependency upgrades were applied.
