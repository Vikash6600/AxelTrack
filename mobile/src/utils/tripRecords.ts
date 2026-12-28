import type { Driver, FleetState, Trip } from '../types/fleet';

export type TripReadings = Pick<Trip, 'end_odo' | 'diesel_liters'>;
export type TripResult = { ok: true; trip: Trip } | { ok: false; error: string };
type TripInput = Omit<Trip, 'distance_km' | 'avg_mileage'>;

export function calculateTrip(input: TripInput): TripResult {
  const { start_odo, end_odo } = input;
  const diesel_liters = Math.round(input.diesel_liters * 100) / 100;
  if (!Number.isInteger(start_odo) || start_odo < 0) {
    return { ok: false, error: 'Enter a non-negative starting odometer in whole kilometres.' };
  }
  if (!Number.isInteger(end_odo) || end_odo <= start_odo || end_odo > 2147483647) {
    return { ok: false, error: 'Enter a whole closing reading above the starting odometer.' };
  }
  if (!Number.isFinite(diesel_liters) || diesel_liters < 0.1 || diesel_liters >= 1e8) {
    return { ok: false, error: 'Enter a diesel amount between 0.1 and 99,999,999.99 litres.' };
  }
  const distance_km = end_odo - start_odo;
  const avg_mileage = distance_km / diesel_liters;
  if (avg_mileage >= 999999.99995) {
    return { ok: false, error: 'Check the distance and diesel amount. Mileage is too high.' };
  }
  return { ok: true, trip: { ...input, diesel_liters, distance_km, avg_mileage } };
}

export function correctTrip(trips: Trip[], id: string, readings: TripReadings): TripResult {
  const current = trips.find(t => t.id === id);
  if (!current) return { ok: false, error: 'This trip is no longer available.' };
  const { end_odo, diesel_liters } = readings;
  const nextStart = trips.reduce((limit, t) =>
    t.vehicle_id === current.vehicle_id && t.start_odo >= current.end_odo
      ? Math.min(limit, t.start_odo) : limit, Infinity);
  if (end_odo > nextStart) {
    return { ok: false, error: 'The next trip starts at ' + nextStart.toLocaleString('en-IN') + ' km. Use a closing reading at or below it.' };
  }
  return calculateTrip({ ...current, end_odo, diesel_liters });
}

export function applyTrip(state: FleetState, trip: Trip, editing: boolean, driver?: Driver | null): FleetState {
  return {
    ...state,
    drivers: driver ? [...state.drivers, driver] : state.drivers,
    trips: editing ? state.trips.map(t => t.id === trip.id ? trip : t) : [trip, ...state.trips],
    vehicles: state.vehicles.map(v => v.id === trip.vehicle_id ? {
      ...v,
      current_odometer: Math.max(v.current_odometer, trip.end_odo),
      active_route: !editing && trip.end_odo >= v.current_odometer ? trip.route : v.active_route,
    } : v),
  };
}
