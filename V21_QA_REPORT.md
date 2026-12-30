# V21 fleet QA

## Findings and fixes

- Manage entry duplicated the previous page and staggered the panel, wheel and reading animations. Removed the duplicate render and entrance delays. Grouped maintenance and trip records by vehicle and limited the first trip list to 40 rows with Show more.
- Opening Home in the drawer from Manage could leave Manage visible. Home now resets the dashboard.
- Returning from Log Trip reset Inner to Outer. The selected tyre now survives the return.
- A tyre alert could open a healthy pair. It now targets the most worn position.
- An overlapping trip correction showed mileage before the save failed. Invalid previews now suppress the calculation and show the error.
- The demo accepted an existing registration as a new lorry. Both forms now compare registrations ignoring case, spaces and hyphens while allowing the current record during edits. Existing duplicates are untouched. This client check cannot prevent concurrent submissions on separate devices.

## Coverage

- Expo web demo walkthrough included repeated Manage entry, 10/12/14/16-wheel selection, tyre controls, oil, alerts, drawer navigation and fleet lists. Tested invalid readings and fuel, double submission, edit cancellation, saving corrections and reload. A corrected 2,600 km trip using 650 L retained 4 km/L. Duplicate creation was reproduced in the demo. The subsequent registration fix was tested with automated cases.
- 39 frontend and 15 backend tests passed, including 10,000 trips, lift axle, partial records and registration checks. The large list test covers rendering behavior, not device timing.
- Temporary PostgreSQL via PGlite with simulated authentication covered migrations 0001 through 0006, trip creation and retries, edits, overlap rejection and driver permissions.
- Android Expo Go launched on a software-rendered emulator. Physical device frame timing, iOS runtime, live authentication, multi-device sync and production data were outside this run. Vite warned about a 897 kB minified web bundle.

## Database

No SQL is required for these interface fixes. For Supabase, run [the read-only compatibility check](backend/supabase/scripts/check_fleet_version.sql) in SQL Editor. Three true values indicate the expected tables and function markers. For any false value, review [backend setup](backend/README.md) and deployed migrations before making changes. Skip sample data on an existing fleet.
