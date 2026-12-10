import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createBackendServer } from '../src/server.mjs';

async function apiFetch(baseUrl, pathname, options = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Client-Platform': 'e2e-test',
      ...(options.headers ?? {}),
    },
  });
  const body = await res.json();
  return { status: res.status, body };
}

describe('AxlePulse Backend API — Full Screen, Action & Contract Suite', () => {
  let server;
  let baseUrl;
  let tmpDir;
  let dbPath;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axlepulse-api-test-'));
    dbPath = path.join(tmpDir, 'db.json');
    const created = createBackendServer({ dbPath, silentLogs: true });
    server = created.server;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('1. GET /health & GET /api/fleet/snapshot hydrate Home (Truck at glance) cleanly with zero billing fields', async () => {
    const health = await apiFetch(baseUrl, '/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.ok, true);
    assert.equal(health.body.counts.vehicles, 4);
    assert.equal(health.body.counts.routes, 4);
    assert.equal(health.body.counts.drivers, 4);
    assert.equal(health.body.counts.trips, 8);
    assert.equal(health.body.counts.tire_positions, 52); // 12+14+10+16
    assert.equal(health.body.counts.oil_services, 16); // 4 * 4

    const snap = await apiFetch(baseUrl, '/api/fleet/snapshot');
    assert.equal(snap.status, 200);
    assert.equal(snap.body.preferences.theme_mode, 'light');
    assert.deepEqual(snap.body.preferences.home_sections, {
      heroMileage: true,
      quickActions: true,
      fleetLorries: true,
      needsAction: true,
      lastHandover: true,
    });
    const keysText = JSON.stringify(snap.body.data).toLowerCase();
    assert.equal(keysText.includes('invoice'), false);
    assert.equal(keysText.includes('billing'), false);
  });

  it('2. Vehicles Master (14_lift onboarding, 409 duplicate guard, 10W->14W morph, monotonic odo guard)', async () => {
    const addRes = await apiFetch(baseUrl, '/api/vehicles', {
      method: 'POST',
      headers: { 'Idempotency-Key': 'mut-veh-1' },
      body: JSON.stringify({
        reg_number: 'TN 52 X 1122',
        wheel_config: '14_lift',
        current_odometer: 125000,
        active_route: 'Namakkal Yard',
        status: 'At Yard',
        model_name: 'Ashok Leyland 4225 Lift',
      }),
    });
    assert.equal(addRes.status, 201);
    assert.equal(addRes.body.vehicle.reg_number, 'TN 52 X 1122');
    assert.equal(addRes.body.tire_positions.length, 14);
    assert.equal(addRes.body.oil_services.length, 4);
    assert.equal(
      addRes.body.tire_positions.some((t) => t.axle_id === 'lift-1'),
      true
    );

    const dupRes = await apiFetch(baseUrl, '/api/vehicles', {
      method: 'POST',
      body: JSON.stringify({
        reg_number: 'tn 52 x 1122',
        wheel_config: '10',
        current_odometer: 1000,
        active_route: 'Yard',
        status: 'At Yard',
      }),
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.error.code, 'DUPLICATE_REG_NUMBER');

    const badOdo = await apiFetch(
      baseUrl,
      `/api/vehicles/${encodeURIComponent(addRes.body.vehicle.id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ current_odometer: 90000 }),
      }
    );
    assert.equal(badOdo.status, 400);
    assert.equal(badOdo.body.error.code, 'MONOTONIC_ODOMETER_VIOLATION');

    // Morph 10W vehicle (veh-tn28-7742) -> 14W adds rear-3 axle slots cleanly
    const morphRes = await apiFetch(baseUrl, '/api/vehicles/veh-tn28-7742', {
      method: 'PATCH',
      body: JSON.stringify({ wheel_config: '14' }),
    });
    assert.equal(morphRes.status, 200);
    assert.equal(morphRes.body.tire_positions.length, 14);

    // Restore back to 10W
    const revertRes = await apiFetch(baseUrl, '/api/vehicles/veh-tn28-7742', {
      method: 'PATCH',
      body: JSON.stringify({ wheel_config: '10' }),
    });
    assert.equal(revertRes.status, 200);
    assert.equal(revertRes.body.tire_positions.length, 10);
  });

  it('3. Routes Master & Drivers Master CRUD contracts', async () => {
    const createRoute = await apiFetch(baseUrl, '/api/routes', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Namakkal → Bengaluru → Hosur → Namakkal',
        approx_distance_km: 540,
        target_mileage_kml: 4.5,
      }),
    });
    assert.equal(createRoute.status, 201);
    const routeId = createRoute.body.route.id;

    const patchRoute = await apiFetch(baseUrl, `/api/routes/${routeId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: 'Namakkal → Bengaluru → Namakkal',
        approx_distance_km: 520,
        target_mileage_kml: 4.6,
      }),
    });
    assert.equal(patchRoute.status, 200);
    assert.equal(patchRoute.body.route.approx_distance_km, 520);

    const delRoute = await apiFetch(baseUrl, `/api/routes/${routeId}`, { method: 'DELETE' });
    assert.equal(delRoute.status, 200);

    const delAgain = await apiFetch(baseUrl, `/api/routes/${routeId}`, { method: 'DELETE' });
    assert.equal(delAgain.status, 404);
    assert.equal(delAgain.body.error.code, 'ROUTE_NOT_FOUND');

    const createDriver = await apiFetch(baseUrl, '/api/drivers', {
      method: 'POST',
      body: JSON.stringify({ name: 'P. Arumugam', phone: '+91 98422 99110' }),
    });
    assert.equal(createDriver.status, 201);
    const drvId = createDriver.body.driver.id;

    const patchDriver = await apiFetch(baseUrl, `/api/drivers/${drvId}`, {
      method: 'PATCH',
      body: JSON.stringify({ name: 'P. Arumugam', phone: '+91 98422 99111' }),
    });
    assert.equal(patchDriver.status, 200);
    assert.equal(patchDriver.body.driver.phone, '+91 98422 99111');
  });

  it('4. Trips Handover + Validation + Idempotency Replay + Real-Time Tire/Oil Odometer Sync', async () => {
    // Validation guards
    const badOdoTrip = await apiFetch(baseUrl, '/api/trips/handover', {
      method: 'POST',
      body: JSON.stringify({
        vehicle_id: 'veh-tn28-4521',
        driver_id: 'drv-senthil',
        route: 'Namakkal → Delhi → Madurai → Namakkal',
        start_odo: 248600,
        end_odo: 248500,
        diesel_liters: 1000,
        completed_at: '2026-12-10',
      }),
    });
    assert.equal(badOdoTrip.status, 400);
    assert.equal(badOdoTrip.body.error.code, 'INVALID_ODOMETER_RANGE');

    const zeroDiesel = await apiFetch(baseUrl, '/api/trips/handover', {
      method: 'POST',
      body: JSON.stringify({
        vehicle_id: 'veh-tn28-4521',
        driver_id: 'drv-senthil',
        route: 'Namakkal → Delhi → Madurai → Namakkal',
        start_odo: 248600,
        end_odo: 252800,
        diesel_liters: 0,
        completed_at: '2026-12-10',
      }),
    });
    assert.equal(zeroDiesel.status, 400);
    assert.equal(zeroDiesel.body.error.code, 'MUST_BE_POSITIVE');

    // Snapshot of rear-1 L outer before trip
    const beforeTires = await apiFetch(baseUrl, '/api/tires?vehicle_id=veh-tn28-4521');
    const targetBefore = beforeTires.body.tires.find(
      (t) => t.id === 'veh-tn28-4521__rear-1__L__outer'
    );
    const beforeKmRun = targetBefore.telemetry.kmRun;

    // Valid handover trip with inline new driver + Idempotency-Key
    const tripPayload = {
      vehicle_id: 'veh-tn28-4521',
      new_driver_name: 'K. Palanisamy',
      new_driver_phone: '+91 97890 11223',
      route_id: 'rte-delhi',
      route: 'Namakkal → Delhi → Madurai → Namakkal',
      start_odo: 248600,
      end_odo: 252800,
      diesel_liters: 1050,
      completed_at: '2026-12-10',
      notes: 'Full tank top-up at Sankari IOCL',
    };

    const tripRes = await apiFetch(baseUrl, '/api/trips/handover', {
      method: 'POST',
      headers: { 'Idempotency-Key': 'trip-idem-key-001' },
      body: JSON.stringify(tripPayload),
    });
    assert.equal(tripRes.status, 201);
    assert.equal(tripRes.body.newly_created_driver, true);
    assert.equal(tripRes.body.trip.distance_km, 4200);
    assert.equal(tripRes.body.trip.avg_mileage, 4);
    assert.equal(tripRes.body.vehicle.current_odometer, 252800);

    // Verify tire kmRun increased by exactly +4,200 km automatically
    const afterTires = await apiFetch(baseUrl, '/api/tires?vehicle_id=veh-tn28-4521');
    const targetAfter = afterTires.body.tires.find(
      (t) => t.id === 'veh-tn28-4521__rear-1__L__outer'
    );
    assert.equal(targetAfter.telemetry.kmRun, beforeKmRun + 4200);

    // Replay with exact same Idempotency-Key -> 200 & zero duplicate insertion
    const replayRes = await apiFetch(baseUrl, '/api/trips/handover', {
      method: 'POST',
      headers: { 'Idempotency-Key': 'trip-idem-key-001' },
      body: JSON.stringify(tripPayload),
    });
    assert.equal(replayRes.status, 200);
    assert.equal(replayRes.body.idempotent_replay, true);
    assert.equal(replayRes.body.trip.id, tripRes.body.trip.id);
  });

  it('5. Manage → Tyre Management (Pair Replace, Archive History, Target Lifespan Update)', async () => {
    const posIds = [
      'veh-tn28-4521__rear-1__R__outer',
      'veh-tn28-4521__rear-1__R__inner',
    ];
    const repRes = await apiFetch(baseUrl, '/api/tires/replace', {
      method: 'POST',
      headers: { 'Idempotency-Key': 'tire-rep-001' },
      body: JSON.stringify({
        vehicleId: 'veh-tn28-4521',
        positionIds: posIds,
        tire_type: 'Retreaded',
        brand: 'MRF Hot-Cure Lug (Fresh)',
        fitted_odo: 252800,
        fitted_date: '2026-12-10',
        target_km: 42000,
      }),
    });
    assert.equal(repRes.status, 200);
    assert.equal(repRes.body.archived.length, 2);
    assert.equal(repRes.body.updated_positions.length, 2);

    const tiresNow = await apiFetch(baseUrl, '/api/tires?vehicle_id=veh-tn28-4521');
    const replacedOuter = tiresNow.body.tires.find(
      (t) => t.id === 'veh-tn28-4521__rear-1__R__outer'
    );
    assert.equal(replacedOuter.telemetry.kmRun, 0);
    assert.equal(replacedOuter.telemetry.health, 'healthy');
    assert.equal(replacedOuter.tire_type, 'Retreaded');

    const hist = await apiFetch(
      baseUrl,
      '/api/tires/history?position_id=veh-tn28-4521__rear-1__R__outer'
    );
    assert.equal(hist.status, 200);
    assert.equal(hist.body.history.length >= 2, true);

    const targetRes = await apiFetch(baseUrl, '/api/tires/target', {
      method: 'PATCH',
      body: JSON.stringify({ positionIds: posIds, target_km: 45000 }),
    });
    assert.equal(targetRes.status, 200);
    assert.equal(targetRes.body.updated_positions[0].target_km, 45000);
  });

  it('6. Manage → Oil & Grease (Log Service + History + Custom Interval)', async () => {
    const logRes = await apiFetch(baseUrl, '/api/oils/service', {
      method: 'POST',
      headers: { 'Idempotency-Key': 'oil-svc-001' },
      body: JSON.stringify({
        serviceId: 'veh-tn28-4521__engine_oil',
        changed_odo: 252800,
        changed_date: '2026-12-10',
        brand_note: 'Castrol Vecton 15W-40 CI-4+',
      }),
    });
    assert.equal(logRes.status, 200);
    assert.equal(logRes.body.service.last_changed_odo, 252800);
    assert.equal(logRes.body.history_entry.brand_note, 'Castrol Vecton 15W-40 CI-4+');

    const oilsNow = await apiFetch(baseUrl, '/api/oils?vehicle_id=veh-tn28-4521');
    const engineOil = oilsNow.body.oil_services.find(
      (s) => s.id === 'veh-tn28-4521__engine_oil'
    );
    assert.equal(engineOil.telemetry.kmRun, 0);
    assert.equal(engineOil.telemetry.health, 'healthy');

    const patchInterval = await apiFetch(
      baseUrl,
      '/api/oils/veh-tn28-4521__wheel_grease/interval',
      {
        method: 'PATCH',
        body: JSON.stringify({ interval_km: 60000 }),
      }
    );
    assert.equal(patchInterval.status, 200);
    assert.equal(patchInterval.body.service.interval_km, 60000);
  });

  it('7. Insights Summary, Master Settings Preferences, Batch Offline Sync, Persistence Across Restart & Reset Demo', async () => {
    const insights = await apiFetch(baseUrl, '/api/insights/summary');
    assert.equal(insights.status, 200);
    assert.equal(insights.body.summary.trip_count >= 9, true);
    assert.equal(insights.body.summary.total_km_logged > 30000, true);
    assert.equal(insights.body.summary.driver_stats.length >= 5, true);
    assert.equal(insights.body.summary.route_stats.length, 4);

    const badPref = await apiFetch(baseUrl, '/api/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ theme_mode: 'neon-pink' }),
    });
    assert.equal(badPref.status, 400);

    const prefRes = await apiFetch(baseUrl, '/api/preferences', {
      method: 'PATCH',
      body: JSON.stringify({
        theme_mode: 'dark',
        home_sections: { lastHandover: false },
      }),
    });
    assert.equal(prefRes.status, 200);
    assert.equal(prefRes.body.preferences.theme_mode, 'dark');
    assert.equal(prefRes.body.preferences.home_sections.lastHandover, false);

    // Offline outbox batch replay
    const batchRes = await apiFetch(baseUrl, '/api/sync/batch', {
      method: 'POST',
      body: JSON.stringify({
        mutations: [
          {
            client_mutation_id: 'batch-drv-1',
            action_type: 'ADD_DRIVER',
            payload: { name: 'T. Selvam', phone: '+91 98940 55443' },
          },
          {
            client_mutation_id: 'batch-pref-1',
            action_type: 'UPDATE_PREFERENCES',
            payload: { home_sections: { needsAction: false } },
          },
        ],
      }),
    });
    assert.equal(batchRes.status, 200);
    assert.equal(batchRes.body.receipts.length, 2);
    assert.equal(batchRes.body.receipts.every((r) => r.ok), true);

    // Backup & Audit logs
    const backup = await apiFetch(baseUrl, '/api/backup/export');
    assert.equal(backup.status, 200);
    assert.equal(backup.body.schema_version, 'axlepulse.v1');

    const logs = await apiFetch(baseUrl, '/api/logs/requests?limit=20');
    assert.equal(logs.status, 200);
    assert.equal(logs.body.logs.length > 0, true);

    // Restart server backed by same file -> verify changes persisted!
    await new Promise((resolve) => server.close(resolve));
    const restarted = createBackendServer({ dbPath, silentLogs: true });
    server = restarted.server;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr2 = server.address();
    baseUrl = `http://127.0.0.1:${addr2.port}`;

    const snapAfterRestart = await apiFetch(baseUrl, '/api/fleet/snapshot');
    assert.equal(snapAfterRestart.status, 200);
    assert.equal(snapAfterRestart.body.preferences.theme_mode, 'dark');
    assert.equal(snapAfterRestart.body.preferences.home_sections.lastHandover, false);
    assert.equal(snapAfterRestart.body.preferences.home_sections.needsAction, false);
    assert.equal(
      snapAfterRestart.body.data.vehicles.some((v) => v.reg_number === 'TN 52 X 1122'),
      true
    );

    // Reset Demo Data
    const resetRes = await apiFetch(baseUrl, '/api/reset-demo', { method: 'POST' });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.body.data.vehicles.length, 4);
    assert.equal(resetRes.body.preferences.theme_mode, 'light');
  });
});
