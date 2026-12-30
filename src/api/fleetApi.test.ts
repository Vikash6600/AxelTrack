import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  dispatchMutationRemote,
  fetchSnapshotRemote,
  flushOutboxRemote,
  getPendingOutboxCount,
  resetDemoRemote,
} from './fleetApi';

// Load Node backend server directly via dynamic import inside Vitest Node environment
let server: { close: (cb: () => void) => void } | null = null;
let baseUrl = '';

describe('Web fleetApi <-> Backend API integration & offline outbox queue', () => {
  beforeAll(async () => {
    const mod = await import('../../backend/src/server.mjs');
    const created = mod.createBackendServer({ dbPath: ':memory:', silentLogs: true });
    server = created.server;
    await new Promise<void>((resolve) =>
      (created.server as { listen: (p: number, h: string, cb: () => void) => void }).listen(
        0,
        '127.0.0.1',
        resolve
      )
    );
    const addr = (created.server as { address: () => { port: number } }).address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(resolve));
    }
  });

  it('hydrates full snapshot from live backend and dispatches mutations across screens', async () => {
    const snap = await fetchSnapshotRemote(baseUrl);
    expect(snap).not.toBeNull();
    expect(snap!.data.vehicles.length).toBe(4);
    expect(snap!.data.trips.length).toBe(8);

    const tripOk = await dispatchMutationRemote(
      'LOG_HANDOVER_TRIP',
      {
        vehicle_id: 'veh-tn28-7742',
        driver_id: 'drv-velu',
        route_id: 'rte-mumbai',
        route: 'Namakkal → Mumbai → Coimbatore → Namakkal',
        start_odo: 184200,
        end_odo: 186950,
        diesel_liters: 625,
        completed_at: '2026-12-10',
      },
      'vitest-trip-1',
      baseUrl
    );
    expect(tripOk).toBe(true);

    const updated = await fetchSnapshotRemote(baseUrl);
    const lorry = updated!.data.vehicles.find((v) => v.id === 'veh-tn28-7742');
    expect(lorry?.current_odometer).toBe(186950);
    expect(updated!.data.trips[0].distance_km).toBe(2750);

    const resetOk = await resetDemoRemote(baseUrl);
    expect(resetOk).toBe(true);
    expect(getPendingOutboxCount()).toBe(0);
  });

  it('replays an offline completion and correction against one trip ID', async () => {
    const originalFetch = globalThis.fetch;
    const trip_id = 'trip-offline-correction';
    try {
      globalThis.fetch = async () => { throw new Error('offline'); };
      await dispatchMutationRemote('LOG_HANDOVER_TRIP', {
        trip_id, vehicle_id: 'veh-tn28-7742', driver_id: 'drv-velu',
        route: 'Namakkal to Mumbai', start_odo: 184200, end_odo: 186700,
        diesel_liters: 625, completed_at: '2026-12-10',
      }, 'offline-create-trip', baseUrl);
      await dispatchMutationRemote('UPDATE_TRIP', {
        trip_id, end_odo: 186800, diesel_liters: 520,
      }, 'offline-edit-trip', baseUrl);
    } finally {
      globalThis.fetch = originalFetch;
    }
    expect(getPendingOutboxCount(baseUrl)).toBe(2);
    expect(await flushOutboxRemote(baseUrl)).toEqual({ flushed: 2, remaining: 0 });
    const snapshot = await fetchSnapshotRemote(baseUrl);
    const matches = snapshot!.data.trips.filter(t => t.id === trip_id);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({
      distance_km: 2600, avg_mileage: 5, end_odo: 186800, diesel_liters: 520,
    });
    await resetDemoRemote(baseUrl);
  });

  it('queues failed offline mutations and flushes batch when backend returns', async () => {
    // Provide clean mock localStorage for Vitest Node env if window is undefined
    if (typeof globalThis.window === 'undefined') {
      const store = new Map<string, string>();
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: {
          localStorage: {
            getItem: (k: string) => store.get(k) ?? null,
            setItem: (k: string, v: string) => store.set(k, v),
            removeItem: (k: string) => store.delete(k),
          },
        },
      });
    }

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => { throw new Error('offline'); };
    const offlineOk = await dispatchMutationRemote(
      'ADD_DRIVER',
      { id: 'drv-offline-1', name: 'Offline Queue Driver', phone: '+91 90000 11111' },
      'vitest-offline-drv-1',
      baseUrl
    );
    globalThis.fetch = originalFetch;
    expect(offlineOk).toBe(false);
    expect(getPendingOutboxCount(baseUrl)).toBe(1);
    expect(getPendingOutboxCount('http://another-server')).toBe(0);

    const flushRes = await flushOutboxRemote(baseUrl);
    expect(flushRes.flushed).toBe(1);
    expect(flushRes.remaining).toBe(0);

    const snap = await fetchSnapshotRemote(baseUrl);
    expect(snap!.data.drivers.some((d) => d.id === 'drv-offline-1')).toBe(true);
  });
});
