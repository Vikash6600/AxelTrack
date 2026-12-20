import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  BarChart3,
  Disc,
  Fuel,
  Route,
  TrendingUp,
  Truck,
} from 'lucide-react';
import type {
  Driver,
  RouteMaster,
  TireHistoryRecord,
  Trip,
  Vehicle,
  WheelConfig,
} from '../../types/fleet';
import { getWheelConfigMeta } from '../../utils/axleLayouts';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
  formatShortDate,
} from '../../utils/format';
import {
  computeDriverStats,
  computeRouteStats,
  type VehicleFleetSummary,
} from '../../utils/telemetry';

interface InsightsScreenProps {
  vehicles: Vehicle[];
  summaries: VehicleFleetSummary[];
  drivers: Driver[];
  routes: RouteMaster[];
  trips: Trip[];
  tireHistory: TireHistoryRecord[];
  onSelectTrip: (trip: Trip) => void;
  onSelectVehicle: (vehicleId: string) => void;
}

export const InsightsScreen: React.FC<InsightsScreenProps> = ({
  vehicles,
  summaries,
  drivers,
  routes,
  trips,
  tireHistory,
  onSelectTrip,
  onSelectVehicle,
}) => {
  const [hoveredTripId, setHoveredTripId] = useState<string | null>(null);

  const vehicleMap = useMemo(
    () => new Map(vehicles.map((v) => [v.id, v])),
    [vehicles]
  );

  const fleetTotals = useMemo(() => {
    const dist = trips.reduce((s, t) => s + Math.max(0, t.distance_km), 0);
    const diesel = trips.reduce((s, t) => s + Math.max(0, t.diesel_liters), 0);
    const avg = diesel > 0 ? dist / diesel : 0;
    const bestTruck = [...summaries]
      .filter((s) => s.avgMileage > 0)
      .sort((a, b) => b.avgMileage - a.avgMileage)[0];
    return { dist, diesel, avg, bestTruck };
  }, [trips, summaries]);

  // Chronological trips for SVG mileage trend line
  const chartTrips = useMemo(() => {
    return [...trips]
      .sort((a, b) => a.completed_at.localeCompare(b.completed_at))
      .slice(-12);
  }, [trips]);

  const chartGeometry = useMemo(() => {
    if (chartTrips.length === 0) return null;
    const width = 620;
    const height = 180;
    const padX = 28;
    const padY = 22;

    const values = chartTrips.map((t) => t.avg_mileage);
    const minVal = Math.max(0, Math.floor((Math.min(...values) - 0.35) * 10) / 10);
    const maxVal = Math.ceil((Math.max(...values) + 0.35) * 10) / 10;
    const range = Math.max(0.5, maxVal - minVal);

    const points = chartTrips.map((t, i) => {
      const x =
        chartTrips.length === 1
          ? width / 2
          : padX + (i / (chartTrips.length - 1)) * (width - padX * 2);
      const y =
        height -
        padY -
        ((t.avg_mileage - minVal) / range) * (height - padY * 2);
      return { trip: t, x, y };
    });

    const linePath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
            height - padY
          ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(
            1
          )} Z`
        : '';

    return { width, height, padY, minVal, maxVal, points, linePath, areaPath };
  }, [chartTrips]);

  // Efficiency grouped by wheel configuration (10W / 12W / 14W / 16W)
  const wheelClassStats = useMemo(() => {
    const map = new Map<
      WheelConfig,
      { config: WheelConfig; dist: number; diesel: number; trucks: number }
    >();
    for (const v of vehicles) {
      const entry = map.get(v.wheel_config) ?? {
        config: v.wheel_config,
        dist: 0,
        diesel: 0,
        trucks: 0,
      };
      entry.trucks++;
      map.set(v.wheel_config, entry);
    }
    for (const t of trips) {
      const v = vehicleMap.get(t.vehicle_id);
      if (!v) continue;
      const entry = map.get(v.wheel_config);
      if (!entry) continue;
      entry.dist += t.distance_km;
      entry.diesel += t.diesel_liters;
    }
    return [...map.values()].map((e) => ({
      ...e,
      meta: getWheelConfigMeta(e.config),
      avg: e.diesel > 0 ? e.dist / e.diesel : 0,
    }));
  }, [vehicles, trips, vehicleMap]);

  const maxWheelAvg = useMemo(
    () => Math.max(1, ...wheelClassStats.map((w) => w.avg)),
    [wheelClassStats]
  );

  // Original vs Retreaded real durability from tire_history
  const tireDurability = useMemo(() => {
    const orig = tireHistory.filter((h) => h.tire_type === 'Original');
    const retr = tireHistory.filter((h) => h.tire_type === 'Retreaded');
    const avgOrig =
      orig.length > 0
        ? orig.reduce((s, h) => s + h.total_km_run, 0) / orig.length
        : 0;
    const avgRetr =
      retr.length > 0
        ? retr.reduce((s, h) => s + h.total_km_run, 0) / retr.length
        : 0;
    const longest = [...tireHistory].sort(
      (a, b) => b.total_km_run - a.total_km_run
    )[0];

    return {
      origCount: orig.length,
      retrCount: retr.length,
      avgOrig,
      avgRetr,
      longest,
    };
  }, [tireHistory]);

  const routeStats = useMemo(
    () => computeRouteStats(routes, trips),
    [routes, trips]
  );
  const driverStats = useMemo(
    () => computeDriverStats(drivers, trips),
    [drivers, trips]
  );
  const maxDriverAvg = useMemo(
    () => Math.max(1, ...driverStats.map((d) => d.avgMileage)),
    [driverStats]
  );

  const activePoint =
    chartGeometry?.points.find((p) => p.trip.id === hoveredTripId) ??
    chartGeometry?.points[chartGeometry.points.length - 1];

  return (
    <div className="max-w-[1060px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div
            className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5"
            style={{ color: 'var(--accent)' }}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Fleet Intelligence
          </div>
          <h1
            className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5"
            style={{ color: 'var(--ink)' }}
          >
            Insights &amp; Efficiency
          </h1>
        </div>
        <div
          className="text-xs font-mono-tabular"
          style={{ color: 'var(--ink-muted)' }}
        >
          Across {vehicles.length} lorries · {trips.length} round trips
        </div>
      </div>

      {/* Top Hero Insights Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl p-4 liquid-glass">
          <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
            Fleet Fuel Average
          </div>
          <div
            className="text-2xl font-extrabold font-mono-tabular mt-1"
            style={{ color: 'var(--accent)' }}
          >
            {formatMileage(fleetTotals.avg)}
          </div>
          <div className="text-[11px] font-mono-tabular mt-1" style={{ color: 'var(--ink-muted)' }}>
            Weighted across all trips
          </div>
        </div>

        <div className="rounded-2xl p-4 liquid-glass">
          <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
            Total Distance Logged
          </div>
          <div
            className="text-2xl font-extrabold font-mono-tabular mt-1"
            style={{ color: 'var(--ink)' }}
          >
            {formatKm(fleetTotals.dist)}
          </div>
          <div className="text-[11px] font-mono-tabular mt-1" style={{ color: 'var(--ink-muted)' }}>
            {trips.length} completed handovers
          </div>
        </div>

        <div className="rounded-2xl p-4 liquid-glass">
          <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
            Total Diesel Filled
          </div>
          <div
            className="text-2xl font-extrabold font-mono-tabular mt-1"
            style={{ color: 'var(--ink)' }}
          >
            {formatIndianNumber(fleetTotals.diesel)} L
          </div>
          <div className="text-[11px] font-mono-tabular mt-1" style={{ color: 'var(--ink-muted)' }}>
            Full-tank handover ledger
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            fleetTotals.bestTruck && onSelectVehicle(fleetTotals.bestTruck.vehicle.id)
          }
          className="rounded-2xl p-4 liquid-glass text-left cursor-pointer hover:opacity-90 transition-opacity"
        >
          <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
            Most Efficient Lorry
          </div>
          <div
            className="text-xl font-extrabold font-mono-tabular mt-1 truncate"
            style={{ color: 'var(--present)' }}
          >
            {fleetTotals.bestTruck
              ? formatMileage(fleetTotals.bestTruck.avgMileage)
              : '—'}
          </div>
          <div className="text-[11px] font-mono-tabular mt-1 truncate" style={{ color: 'var(--ink)' }}>
            {fleetTotals.bestTruck?.vehicle.reg_number ?? 'No trips yet'}
          </div>
        </button>
      </div>

      {/* Trip-by-Trip Fuel Mileage SVG Trend Chart */}
      <div className="rounded-3xl p-5 liquid-glass space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-bold" style={{ color: 'var(--ink)' }}>
              Diesel Mileage Trend (km/L per Handover)
            </h2>
          </div>

          {activePoint && (
            <button
              type="button"
              onClick={() => onSelectTrip(activePoint.trip)}
              className="px-3 py-1 rounded-full text-xs font-mono-tabular font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-strong)',
              }}
            >
              {vehicleMap.get(activePoint.trip.vehicle_id)?.reg_number} ·{' '}
              {formatMileage(activePoint.trip.avg_mileage)} ·{' '}
              {formatShortDate(activePoint.trip.completed_at)}
            </button>
          )}
        </div>

        {chartGeometry ? (
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
              className="w-full h-44 select-none"
            >
              <defs>
                <linearGradient id="insightAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#48B89F" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#48B89F" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Horizontal guide lines */}
              {[0.25, 0.5, 0.75].map((ratio) => {
                const y =
                  chartGeometry.padY +
                  ratio * (chartGeometry.height - chartGeometry.padY * 2);
                return (
                  <line
                    key={ratio}
                    x1={20}
                    y1={y}
                    x2={chartGeometry.width - 20}
                    y2={y}
                    stroke="var(--line)"
                    strokeDasharray="4 4"
                    strokeWidth={1}
                  />
                );
              })}

              {/* Area fill */}
              <motion.path
                d={chartGeometry.areaPath}
                fill="url(#insightAreaGrad)"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4 }}
              />

              {/* Trend line */}
              <motion.path
                d={chartGeometry.linePath}
                fill="none"
                stroke="var(--accent)"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              />

              {/* Interactive points */}
              {chartGeometry.points.map((pt) => {
                const isActive = activePoint?.trip.id === pt.trip.id;
                return (
                  <g
                    key={pt.trip.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredTripId(pt.trip.id)}
                    onClick={() => onSelectTrip(pt.trip)}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 6.5 : 4.2}
                      fill={isActive ? 'var(--accent-strong)' : 'var(--surface)'}
                      stroke="var(--accent)"
                      strokeWidth={2.2}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        ) : (
          <div className="p-6 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
            Log round trips to view the diesel mileage trend graph.
          </div>
        )}
      </div>

      {/* 2-Column Insights Grid: Wheel Class Efficiency + Tire Durability */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Efficiency by Axle Class */}
        <div className="rounded-3xl p-5 liquid-glass space-y-3">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-bold" style={{ color: 'var(--ink)' }}>
              Mileage by Axle Configuration
            </h2>
          </div>

          <div className="space-y-3">
            {wheelClassStats.map((item) => {
              const ratio = Math.min(1, item.avg / maxWheelAvg);
              return (
                <div key={item.config} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                      {item.meta.label}{' '}
                      <span style={{ color: 'var(--ink-muted)' }}>
                        ({item.trucks} {item.trucks === 1 ? 'lorry' : 'lorries'})
                      </span>
                    </span>
                    <span
                      className="font-mono-tabular font-bold"
                      style={{ color: 'var(--accent)' }}
                    >
                      {item.avg > 0 ? formatMileage(item.avg) : '—'}
                    </span>
                  </div>
                  <div
                    className="h-2 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--surface-muted)' }}
                  >
                    <motion.div
                      className="h-full w-full rounded-full"
                      style={{
                        backgroundColor: 'var(--accent)',
                        transformOrigin: 'left',
                      }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: ratio }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Original vs Retreaded Real Tire Durability */}
        <div className="rounded-3xl p-5 liquid-glass space-y-3">
          <div className="flex items-center gap-2">
            <Disc className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-bold" style={{ color: 'var(--ink)' }}>
              Original vs. Retreaded Tire Life
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div
              className="p-3.5 rounded-2xl border"
              style={{
                backgroundColor: 'var(--surface-muted)',
                borderColor: 'var(--line)',
              }}
            >
              <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                Original Avg Life
              </div>
              <div
                className="text-lg font-extrabold font-mono-tabular mt-1"
                style={{ color: 'var(--present)' }}
              >
                {tireDurability.avgOrig > 0
                  ? formatKm(tireDurability.avgOrig)
                  : '—'}
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                From {tireDurability.origCount} archived {tireDurability.origCount === 1 ? 'tire' : 'tires'}
              </div>
            </div>

            <div
              className="p-3.5 rounded-2xl border"
              style={{
                backgroundColor: 'var(--surface-muted)',
                borderColor: 'var(--line)',
              }}
            >
              <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                Retreaded Avg Life
              </div>
              <div
                className="text-lg font-extrabold font-mono-tabular mt-1"
                style={{ color: 'var(--accent)' }}
              >
                {tireDurability.avgRetr > 0
                  ? formatKm(tireDurability.avgRetr)
                  : '—'}
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                From {tireDurability.retrCount} archived {tireDurability.retrCount === 1 ? 'tire' : 'tires'}
              </div>
            </div>
          </div>

          {tireDurability.longest && (
            <div
              className="p-3 rounded-2xl border flex items-center justify-between text-xs"
              style={{
                backgroundColor: 'var(--present-soft)',
                borderColor: 'var(--line)',
              }}
            >
              <div>
                <div className="font-bold" style={{ color: 'var(--present)' }}>
                  Longest-Lasting Archived Tire
                </div>
                <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {tireDurability.longest.tire_type} · {tireDurability.longest.brand}
                </div>
              </div>
              <span
                className="font-mono-tabular font-extrabold text-sm"
                style={{ color: 'var(--present)' }}
              >
                {formatKm(tireDurability.longest.total_km_run)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Route Target Variance & Driver Rankings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-3xl p-5 liquid-glass space-y-3">
          <div className="flex items-center gap-2">
            <Route className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-bold" style={{ color: 'var(--ink)' }}>
              Route Benchmark Performance
            </h2>
          </div>

          <div className="space-y-2">
            {routeStats.map((rs) => {
              const delta = rs.varianceFromTarget;
              const positive = delta >= 0;
              return (
                <div
                  key={rs.route.id}
                  className="p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    borderColor: 'var(--line)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate" style={{ color: 'var(--ink)' }}>
                      {rs.route.name}
                    </div>
                    <div
                      className="text-[11px] font-mono-tabular mt-0.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      Target {formatMileage(rs.route.target_mileage_kml)} ·{' '}
                      {rs.tripCount} {rs.tripCount === 1 ? 'trip' : 'trips'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className="font-mono-tabular font-extrabold"
                      style={{ color: 'var(--ink)' }}
                    >
                      {rs.avgMileage > 0 ? formatMileage(rs.avgMileage) : '—'}
                    </div>
                    {rs.avgMileage > 0 && (
                      <div
                        className="text-[10px] font-mono-tabular font-bold"
                        style={{
                          color: positive ? 'var(--present)' : 'var(--absent)',
                        }}
                      >
                        {positive ? '+' : ''}
                        {delta.toFixed(2)} vs target
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl p-5 liquid-glass space-y-3">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-bold" style={{ color: 'var(--ink)' }}>
              Driver Fuel Efficiency Rankings
            </h2>
          </div>

          <div className="space-y-2.5">
            {driverStats.map((ds, idx) => {
              const ratio = Math.min(1, ds.avgMileage / maxDriverAvg);
              return (
                <div key={ds.driver.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold" style={{ color: 'var(--ink)' }}>
                      #{idx + 1} {ds.driver.name}
                    </span>
                    <span
                      className="font-mono-tabular font-bold"
                      style={{ color: 'var(--present)' }}
                    >
                      {formatMileage(ds.avgMileage)}
                    </span>
                  </div>
                  <div
                    className="h-2 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--surface-muted)' }}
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
                    className="flex justify-between text-[10px] font-mono-tabular"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <span>
                      {ds.tripCount} trips · {formatKm(ds.totalDistanceKm)}
                    </span>
                    <span>Best {formatMileage(ds.bestMileage)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Fleet-Wide Diesel Summary Footer */}
      <div
        className="rounded-2xl p-3.5 border flex items-center gap-2.5 text-xs"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line)',
          color: 'var(--ink-muted)',
        }}
      >
        <Fuel className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
        <span>
          Insights update automatically whenever a driver completes a full-tank
          handover trip, replaces a tire, or logs an oil/grease service.
        </span>
      </div>
    </div>
  );
};
