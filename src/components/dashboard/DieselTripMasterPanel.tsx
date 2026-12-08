import React, { useDeferredValue, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Award,
  Filter,
  Fuel,
  Plus,
  Route,
  Search,
  Truck,
} from 'lucide-react';
import type { Driver, RouteMaster, Trip, Vehicle } from '../../types/fleet';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
  formatShortDate,
} from '../../utils/format';
import {
  computeDriverStats,
  computeRouteStats,
  computeTripBenchmarkStatus,
} from '../../utils/telemetry';

interface DieselTripMasterPanelProps {
  vehicles: Vehicle[];
  drivers: Driver[];
  routes: RouteMaster[];
  trips: Trip[];
  selectedVehicleId: string;
  onSelectTrip: (trip: Trip) => void;
  onOpenQuickTrip: () => void;
}

const PAGE_SIZE = 20;

const DieselTripMasterPanelComponent: React.FC<DieselTripMasterPanelProps> = ({
  vehicles,
  drivers,
  routes,
  trips,
  selectedVehicleId,
  onSelectTrip,
  onOpenQuickTrip,
}) => {
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [driverFilter, setDriverFilter] = useState<string>('all');
  const [routeFilter, setRouteFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const vehicleMap = useMemo(
    () => new Map(vehicles.map((v) => [v.id, v])),
    [vehicles]
  );
  const driverMap = useMemo(
    () => new Map(drivers.map((d) => [d.id, d])),
    [drivers]
  );

  const filteredTrips = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return trips.filter((t) => {
      if (scope === 'selected' && t.vehicle_id !== selectedVehicleId) {
        return false;
      }
      if (driverFilter !== 'all' && t.driver_id !== driverFilter) {
        return false;
      }
      if (
        routeFilter !== 'all' &&
        t.route_id !== routeFilter &&
        t.route !== routeFilter
      ) {
        return false;
      }
      if (!q) return true;
      const veh = vehicleMap.get(t.vehicle_id);
      const drv = driverMap.get(t.driver_id);
      return (
        t.route.toLowerCase().includes(q) ||
        (veh?.reg_number.toLowerCase().includes(q) ?? false) ||
        (drv?.name.toLowerCase().includes(q) ?? false) ||
        (t.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    trips,
    scope,
    selectedVehicleId,
    driverFilter,
    routeFilter,
    deferredSearch,
    vehicleMap,
    driverMap,
  ]);

  const totals = useMemo(() => {
    const distance = filteredTrips.reduce(
      (s, t) => s + Math.max(0, t.distance_km),
      0
    );
    const diesel = filteredTrips.reduce(
      (s, t) => s + Math.max(0, t.diesel_liters),
      0
    );
    return {
      count: filteredTrips.length,
      distance,
      diesel,
      avgMileage: diesel > 0 ? distance / diesel : 0,
    };
  }, [filteredTrips]);

  const truckBreakdown = useMemo(() => {
    return vehicles.map((v) => {
      const vTrips = trips.filter((t) => t.vehicle_id === v.id);
      const dist = vTrips.reduce((s, t) => s + t.distance_km, 0);
      const diesel = vTrips.reduce((s, t) => s + t.diesel_liters, 0);
      return {
        vehicle: v,
        trips: vTrips.length,
        dist,
        diesel,
        avg: diesel > 0 ? dist / diesel : 0,
      };
    });
  }, [vehicles, trips]);

  const routeStats = useMemo(
    () => computeRouteStats(routes, trips),
    [routes, trips]
  );

  const driverStats = useMemo(
    () => computeDriverStats(drivers, trips),
    [drivers, trips]
  );
  const maxDriverMileage = useMemo(
    () => Math.max(1, ...driverStats.map((d) => d.avgMileage)),
    [driverStats]
  );

  const visibleTrips = filteredTrips.slice(0, visibleCount);

  return (
    <div className="max-w-[1060px] mx-auto space-y-5">
      {/* Header + Add Handover CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1
            className="text-xl sm:text-2xl font-extrabold tracking-tight"
            style={{ color: 'var(--ink)' }}
          >
            Diesel &amp; Trip Details Master
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            Full-tank handover register across lorries, drivers, and routes
            (liters &amp; km/L only)
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenQuickTrip}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--on-accent)',
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          Log Handover Trip
        </button>
      </div>

      {/* Diesel Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl liquid-glass">
          <div
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--ink-muted)' }}
          >
            Handover Trips
          </div>
          <div
            className="text-xl font-extrabold font-mono-tabular mt-0.5"
            style={{ color: 'var(--ink)' }}
          >
            {totals.count}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl liquid-glass">
          <div
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--ink-muted)' }}
          >
            Total Distance
          </div>
          <div
            className="text-xl font-extrabold font-mono-tabular mt-0.5"
            style={{ color: 'var(--ink)' }}
          >
            {formatKm(totals.distance)}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl liquid-glass">
          <div
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--ink-muted)' }}
          >
            Total Diesel
          </div>
          <div
            className="text-xl font-extrabold font-mono-tabular mt-0.5"
            style={{ color: 'var(--ink)' }}
          >
            {formatIndianNumber(totals.diesel)} L
          </div>
        </div>
        <div
          className="p-3.5 rounded-2xl border"
          style={{
            backgroundColor: 'var(--present-soft)',
            borderColor: 'var(--line)',
          }}
        >
          <div
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--present)' }}
          >
            Average Mileage
          </div>
          <div
            className="text-xl font-extrabold font-mono-tabular mt-0.5"
            style={{ color: 'var(--present)' }}
          >
            {formatMileage(totals.avgMileage)}
          </div>
        </div>
      </div>

      {/* By-Lorry & By-Route Quick Efficiency Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-4 rounded-3xl liquid-glass space-y-2.5">
          <div
            className="flex items-center gap-1.5 text-xs font-bold"
            style={{ color: 'var(--ink)' }}
          >
            <Truck className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            Diesel Efficiency by Lorry
          </div>
          <div className="space-y-1.5">
            {truckBreakdown.map((item) => (
              <div
                key={item.vehicle.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs"
                style={{ backgroundColor: 'var(--surface-muted)' }}
              >
                <span
                  className="font-mono-tabular font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  {item.vehicle.reg_number}
                </span>
                <span
                  className="text-[11px] font-mono-tabular"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {formatIndianNumber(item.diesel)} L
                </span>
                <span
                  className="font-mono-tabular font-bold"
                  style={{ color: 'var(--present)' }}
                >
                  {formatMileage(item.avg)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-3xl liquid-glass space-y-2.5">
          <div
            className="flex items-center gap-1.5 text-xs font-bold"
            style={{ color: 'var(--ink)' }}
          >
            <Route className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            Diesel Efficiency by Route
          </div>
          <div className="space-y-1.5">
            {routeStats.map((rs) => (
              <div
                key={rs.route.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs"
                style={{ backgroundColor: 'var(--surface-muted)' }}
              >
                <span
                  className="font-semibold truncate"
                  style={{ color: 'var(--ink)' }}
                >
                  {rs.route.name}
                </span>
                <span
                  className="font-mono-tabular font-bold shrink-0"
                  style={{ color: 'var(--present)' }}
                >
                  {rs.avgMileage > 0 ? formatMileage(rs.avgMileage) : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Driver-Wise Mileage Comparison */}
      <div className="p-4 rounded-3xl liquid-glass space-y-2.5">
        <div className="flex items-center justify-between">
          <div
            className="flex items-center gap-1.5 text-xs font-bold"
            style={{ color: 'var(--ink)' }}
          >
            <Award className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            Driver-Wise Mileage Comparison
          </div>
          <span
            className="text-[11px] font-mono-tabular"
            style={{ color: 'var(--ink-muted)' }}
          >
            Fleet-wide avg km/L
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {driverStats.map((stat, idx) => {
            const ratio = Math.min(1, stat.avgMileage / maxDriverMileage);
            return (
              <div
                key={stat.driver.id}
                className="p-3 rounded-2xl border space-y-1.5"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-5 h-5 rounded-md border flex items-center justify-center text-[10px] font-mono-tabular font-bold shrink-0"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--line)',
                        color: 'var(--accent)',
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <span
                      className="text-xs font-bold truncate"
                      style={{ color: 'var(--ink)' }}
                    >
                      {stat.driver.name}
                    </span>
                  </div>
                  <span
                    className="text-xs font-extrabold font-mono-tabular shrink-0"
                    style={{ color: 'var(--present)' }}
                  >
                    {formatMileage(stat.avgMileage)}
                  </span>
                </div>
                <div
                  className="w-full h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--surface)' }}
                >
                  <motion.div
                    className="h-full w-full rounded-full"
                    style={{
                      backgroundColor: 'var(--present)',
                      transformOrigin: 'left',
                    }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: ratio }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                  />
                </div>
                <div
                  className="flex items-center justify-between text-[10px] font-mono-tabular"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <span>
                    {stat.tripCount} trips · {formatKm(stat.totalDistanceKm)}
                  </span>
                  <span>{formatIndianNumber(stat.totalDieselLiters)} L</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="p-3.5 rounded-2xl liquid-glass space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--ink-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Search lorry, driver, route or notes..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border rounded-xl focus:outline-none"
              style={{
                backgroundColor: 'var(--surface-muted)',
                borderColor: 'var(--line)',
                color: 'var(--ink)',
              }}
            />
          </div>

          <div
            className="inline-flex p-0.5 rounded-xl border text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--line)',
            }}
          >
            <button
              type="button"
              onClick={() => setScope('all')}
              className="px-2.5 py-1 rounded-lg cursor-pointer"
              style={
                scope === 'all'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }
                  : { color: 'var(--ink-muted)' }
              }
            >
              All Lorries
            </button>
            <button
              type="button"
              onClick={() => setScope('selected')}
              className="px-2.5 py-1 rounded-lg cursor-pointer"
              style={
                scope === 'selected'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }
                  : { color: 'var(--ink-muted)' }
              }
            >
              Current Lorry
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1 text-[11px] font-semibold"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Filter className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            Filters:
          </div>
          <select
            value={driverFilter}
            onChange={(e) => setDriverFilter(e.target.value)}
            className="px-2.5 py-1 text-xs border rounded-lg focus:outline-none"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--line)',
              color: 'var(--ink)',
            }}
          >
            <option value="all">All Drivers</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={routeFilter}
            onChange={(e) => setRouteFilter(e.target.value)}
            className="px-2.5 py-1 text-xs border rounded-lg focus:outline-none max-w-[260px]"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--line)',
              color: 'var(--ink)',
            }}
          >
            <option value="all">All Routes</option>
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Master Trip & Diesel Register List */}
      <div className="space-y-2">
        {visibleTrips.length === 0 ? (
          <div
            className="p-6 rounded-2xl border text-center text-xs"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line)',
              color: 'var(--ink-muted)',
            }}
          >
            No handover trips match the selected filters.
          </div>
        ) : (
          visibleTrips.map((trip) => {
            const veh = vehicleMap.get(trip.vehicle_id);
            const drv = driverMap.get(trip.driver_id);
            const bench = computeTripBenchmarkStatus(trip, routes);

            const benchStyle =
              bench.status === 'above'
                ? { bg: 'var(--present-soft)', text: 'var(--present)' }
                : bench.status === 'low'
                ? { bg: 'var(--absent-soft)', text: 'var(--absent)' }
                : { bg: 'var(--surface-muted)', text: 'var(--ink-muted)' };

            return (
              <button
                key={trip.id}
                type="button"
                onClick={() => onSelectTrip(trip)}
                className="w-full p-3.5 rounded-2xl liquid-glass hover:opacity-95 transition-all text-left cursor-pointer group"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="px-2 py-0.5 rounded-md border text-[10px] font-mono-tabular font-bold shrink-0"
                      style={{
                        backgroundColor: 'var(--surface-muted)',
                        borderColor: 'var(--line)',
                        color: 'var(--ink)',
                      }}
                    >
                      {veh?.reg_number ?? '—'}
                    </span>
                    <span
                      className="text-xs font-bold truncate"
                      style={{ color: 'var(--ink)' }}
                    >
                      {trip.route}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-semibold"
                      style={{
                        backgroundColor: benchStyle.bg,
                        color: benchStyle.text,
                      }}
                    >
                      {bench.label}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 text-xs font-extrabold font-mono-tabular"
                      style={{ color: 'var(--present)' }}
                    >
                      <Fuel className="w-3.5 h-3.5" />
                      {formatMileage(trip.avg_mileage)}
                    </span>
                    <ArrowUpRight
                      className="w-3.5 h-3.5"
                      style={{ color: 'var(--ink-faint)' }}
                    />
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 mt-2 text-[11px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <span>
                    Driver:{' '}
                    <strong style={{ color: 'var(--ink)' }}>
                      {drv?.name ?? 'Unknown'}
                    </strong>{' '}
                    · {formatShortDate(trip.completed_at)}
                  </span>
                  <span className="font-mono-tabular">
                    {formatIndianNumber(trip.start_odo)} →{' '}
                    {formatIndianNumber(trip.end_odo)} km (
                    {formatKm(trip.distance_km)}) ·{' '}
                    <strong style={{ color: 'var(--ink)' }}>
                      {formatIndianNumber(trip.diesel_liters)} L
                    </strong>
                  </span>
                </div>
              </button>
            );
          })
        )}

        {filteredTrips.length > visibleCount && (
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            className="w-full py-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line)',
              color: 'var(--accent)',
            }}
          >
            Show More ({filteredTrips.length - visibleCount} remaining)
          </button>
        )}
      </div>
    </div>
  );
};

export const DieselTripMasterPanel = React.memo(DieselTripMasterPanelComponent);
