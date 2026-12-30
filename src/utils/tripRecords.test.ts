import { describe, expect, it } from 'vitest';
import { applyTrip, correctTrip } from '../../mobile/src/utils/tripRecords';
import { createSeedFleetState } from '../data/seedFleet';

describe('completed trip corrections on mobile and web', () => {
  const fleet = createSeedFleetState();
  const trip = fleet.trips[0];
  const readings = { end_odo: trip.start_odo + 1500, diesel_liters: 375.25 };

  it('preserves identity, route and driver and recalculates mileage in place', () => {
    const result = correctTrip([trip], trip.id, readings);
    if (!result.ok) throw new Error(result.error);
    expect(result.trip).toEqual({ ...trip, ...readings, distance_km: 1500, avg_mileage: 1500 / 375.25 });
    const next = applyTrip(fleet, result.trip, true);
    expect(next.trips).toHaveLength(fleet.trips.length);
    expect(next.trips[0]).toEqual(result.trip);
    expect(next.trips.slice(1)).toEqual(fleet.trips.slice(1));
    expect(next.vehicles.map(v => v.current_odometer)).toEqual(fleet.vehicles.map(v =>
      v.id === trip.vehicle_id ? Math.max(v.current_odometer, readings.end_odo) : v.current_odometer));
  });

  it('only caps an extension against the next trip of the same lorry', () => {
    const next = { ...trip, id: 'later', start_odo: trip.end_odo + 1 };
    const extended = { ...readings, end_odo: trip.end_odo + 2 };
    expect(correctTrip([trip, next], trip.id, extended).ok).toBe(false);
    expect(correctTrip([trip, next], trip.id, { ...extended, end_odo: next.start_odo }).ok).toBe(true);
    expect(correctTrip([trip, { ...next, vehicle_id: 'other' }], trip.id, extended).ok).toBe(true);
  });

  it('rejects missing trips and invalid readings', () => {
    expect(correctTrip([], trip.id, readings).ok).toBe(false);
    for (const patch of [{ end_odo: trip.start_odo }, { end_odo: trip.end_odo + 0.1 },
      { diesel_liters: NaN }, { diesel_liters: 0 }, { diesel_liters: Infinity }]) {
      expect(correctTrip([trip], trip.id, { ...readings, ...patch }).ok).toBe(false);
    }
  });
});
