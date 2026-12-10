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

    const offlineOk = await dispatchMutationRemote(
      'ADD_DRIVER',
      { id: 'drv-offline-1', name: 'Offline Queue Driver', phone: '+91 90000 11111' },
      'vitest-offline-drv-1',
      'http://127.0.0.1:1'
    );
    expect(offlineOk).toBe(false);
    expect(getPendingOutboxCount()).toBe(1);

    const flushRes = await flushOutboxRemote(baseUrl);
    expect(flushRes.flushed).toBe(1);
    expect(flushRes.remaining).toBe(0);

    const snap = await fetchSnapshotRemote(baseUrl);
    expect(snap!.data.drivers.some((d) => d.id === 'drv-offline-1')).toBe(true);
  });
});
