import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Disc,
  Droplets,
  Fuel,
  Gauge,
  MapPin,
  Route,
  Truck,
} from 'lucide-react';
import type {
  OilService,
  RouteMaster,
  TirePosition,
  Trip,
  Vehicle,
} from '../../types/fleet';
import { formatTirePositionName, getWheelConfigMeta } from '../../utils/axleLayouts';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
} from '../../utils/format';
import {
  computeOilTelemetry,
  computeTireTelemetry,
  computeTripBenchmarkStatus,
  OIL_SERVICE_META,
  type VehicleFleetSummary,
} from '../../utils/telemetry';

interface HomeScreenProps {
  vehicles: Vehicle[];
  summaries: VehicleFleetSummary[];
  selectedVehicle: Vehicle;
  tires: TirePosition[];
  oils: OilService[];
  trips: Trip[];
  routes: RouteMaster[];
  fleetAvgMileage: number;
  fleetTotalDieselLiters: number;
  fleetTotalDistanceKm: number;
  onSelectVehicle: (vehicleId: string) => void;
  onOpenChassis: (tire?: TirePosition) => void;
  onOpenInsights: () => void;
  onOpenTrips: () => void;
  onQuickTrip: () => void;
  onQuickOil: () => void;
  onQuickTireReplace: () => void;
  onAddVehicle: () => void;
}

interface FleetActionItem {
  id: string;
  severity: 'danger' | 'warning';
  title: string;
  subtitle: string;
  badge: string;
  onClick: () => void;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatTodayLabel(): string {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

const TOP_ACTIONS = 3;

export const HomeScreen: React.FC<HomeScreenProps> = ({
  vehicles,
  summaries,
  selectedVehicle,
  tires,
  oils,
  trips,
  routes,
  fleetAvgMileage,
  fleetTotalDieselLiters,
  fleetTotalDistanceKm,
  onSelectVehicle,
  onOpenChassis,
  onOpenInsights,
  onOpenTrips,
  onQuickTrip,
  onQuickOil,
  onQuickTireReplace,
  onAddVehicle,
}) => {
  const [showAllActions, setShowAllActions] = useState(false);

  const activeSummary =
    summaries.find((s) => s.vehicle.id === selectedVehicle.id) ?? summaries[0];

  const maxVehicleKm = useMemo(
    () => Math.max(1, ...summaries.map((s) => s.totalDistanceKm)),
    [summaries]
  );

  const onTripCount = vehicles.filter((v) => v.status === 'On Trip').length;
  const serviceBayCount = vehicles.filter((v) => v.status === 'Service Bay').length;

  // Build Borewise-style prioritized "Needs action" queue across the fleet
  const actionItems = useMemo<FleetActionItem[]>(() => {
    const items: FleetActionItem[] = [];
    const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));

    // 1. Critical & Warning Tires
    for (const tire of tires) {
      const veh = vehicleMap.get(tire.vehicle_id);
      if (!veh) continue;
      const tel = computeTireTelemetry(tire, veh.current_odometer);
      if (tel.health === 'healthy') continue;
      items.push({
        id: `act-tire-${tire.id}`,
        severity: tel.health === 'critical' ? 'danger' : 'warning',
        title: `${veh.reg_number} · ${formatTirePositionName(
          veh.wheel_config,
          tire,
          false
        )}`,
        subtitle: `${tire.tire_type} · ${formatKm(tel.kmRun)} run (${formatKm(
          tel.remainingKm
        )} left)`,
        badge: tel.health === 'critical' ? 'Change Now' : 'Due Soon',
        onClick: () => {
          onSelectVehicle(veh.id);
          onOpenChassis(tire);
        },
      });
    }

    // 2. Critical & Warning Oil/Grease
    for (const oil of oils) {
      const veh = vehicleMap.get(oil.vehicle_id);
      if (!veh) continue;
      const tel = computeOilTelemetry(oil, veh.current_odometer);
      if (tel.health === 'healthy') continue;
      const meta = OIL_SERVICE_META[oil.service_type];
      items.push({
        id: `act-oil-${oil.id}`,
        severity: tel.health === 'critical' ? 'danger' : 'warning',
        title: `${veh.reg_number} · ${meta.label}`,
        subtitle: `${formatKm(tel.kmRun)} / ${formatKm(
          oil.interval_km
        )} (${formatKm(tel.remainingKm)} left)`,
        badge: tel.health === 'critical' ? 'Overdue' : 'Service Soon',
        onClick: () => {
          onSelectVehicle(veh.id);
          onQuickOil();
        },
      });
    }

    // 3. Low-mileage trips vs Route Master target
    for (const trip of trips.slice(0, 8)) {
      const bench = computeTripBenchmarkStatus(trip, routes);
      if (bench.status !== 'low') continue;
      const veh = vehicleMap.get(trip.vehicle_id);
      if (!veh) continue;
      items.push({
        id: `act-trip-${trip.id}`,
        severity: 'warning',
        title: `${veh.reg_number} · Low Mileage (${formatMileage(
          trip.avg_mileage
        )})`,
        subtitle: `${trip.route} (${bench.label})`,
        badge: 'Check Fuel',
        onClick: () => {
          onSelectVehicle(veh.id);
          onOpenTrips();
        },
      });
    }

    return items.sort((a, b) =>
      a.severity === b.severity ? 0 : a.severity === 'danger' ? -1 : 1
    );
  }, [
    vehicles,
    tires,
    oils,
    trips,
    routes,
    onSelectVehicle,
    onOpenChassis,
    onQuickOil,
    onOpenTrips,
  ]);

  const shownActions = showAllActions
    ? actionItems
    : actionItems.slice(0, TOP_ACTIONS);

  const quickButtons = [
    {
      label: 'Log Trip',
      icon: <Route className="w-5 h-5" />,
      onClick: onQuickTrip,
    },
    {
      label: 'Log Oil',
      icon: <Droplets className="w-5 h-5" />,
      onClick: onQuickOil,
    },
    {
      label: 'Replace Tire',
      icon: <Disc className="w-5 h-5" />,
      onClick: onQuickTireReplace,
    },
    {
      label: 'Add Lorry',
      icon: <Truck className="w-5 h-5" />,
      onClick: onAddVehicle,
    },
    {
      label: 'Insights',
      icon: <BarChart3 className="w-5 h-5" />,
      onClick: onOpenInsights,
    },
  ];

  return (
    <div className="max-w-[980px] mx-auto space-y-5">
      {/* Borewise Greeting Header */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <div
            className="text-xs font-medium"
            style={{ color: 'var(--ink-muted)' }}
          >
            {formatTodayLabel()} · {getGreeting()}
          </div>
          <h1
            className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5"
            style={{ color: 'var(--ink)' }}
          >
            Fleet at a glance
          </h1>
        </div>
        <div
          className="text-right hidden sm:block text-xs font-mono-tabular"
          style={{ color: 'var(--ink-muted)' }}
        >
          {vehicles.length} Lorries · {formatIndianNumber(fleetTotalDieselLiters)} L
          logged
        </div>
      </div>

      {/* Clickable Fleet Switcher Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {summaries.map((s) => {
          const active = s.vehicle.id === selectedVehicle.id;
          const meta = getWheelConfigMeta(s.vehicle.wheel_config);
          return (
            <button
              key={s.vehicle.id}
              type="button"
              onClick={() => onSelectVehicle(s.vehicle.id)}
              className="relative px-3.5 py-2 rounded-2xl border text-left transition-all shrink-0 cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface)',
                borderColor: active ? 'var(--accent)' : 'var(--line)',
              }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="text-xs font-extrabold font-mono-tabular"
                  style={{ color: 'var(--ink)' }}
                >
                  {s.vehicle.reg_number}
                </span>
                <span
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    color: 'var(--accent)',
                  }}
                >
                  {meta.badge}
                </span>
              </div>
              <div
                className="text-[10px] font-mono-tabular mt-0.5"
                style={{ color: 'var(--ink-muted)' }}
              >
                {formatKm(s.vehicle.current_odometer)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Borewise-style Hero Summary Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="rounded-3xl p-5 liquid-glass"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div
              className="text-xs font-semibold flex items-center gap-1.5"
              style={{ color: 'var(--ink-muted)' }}
            >
              <Gauge className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              {selectedVehicle.reg_number} · Master Odometer
            </div>
            <div
              className="text-3xl sm:text-4xl font-extrabold font-mono-tabular tracking-tight mt-1"
              style={{ color: 'var(--ink)' }}
            >
              {formatKm(selectedVehicle.current_odometer)}
            </div>
            <div
              className="flex items-center gap-1.5 text-xs mt-1"
              style={{ color: 'var(--ink-muted)' }}
            >
              <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>{selectedVehicle.active_route}</span>
            </div>
          </div>

          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold font-mono-tabular"
            style={{
              backgroundColor: 'var(--present-soft)',
              color: 'var(--present)',
            }}
          >
            <Fuel className="w-3.5 h-3.5" />
            {activeSummary?.avgMileage
              ? formatMileage(activeSummary.avgMileage)
              : formatMileage(fleetAvgMileage)}
          </div>
        </div>

        <div
          className="my-4 h-px"
          style={{ backgroundColor: 'var(--line)' }}
        />

        {/* 3 Clean Metrics */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <div
              className="text-[11px] font-medium"
              style={{ color: 'var(--ink-muted)' }}
            >
              Diesel Logged
            </div>
            <div
              className="text-sm sm:text-base font-bold font-mono-tabular mt-0.5"
              style={{ color: 'var(--present)' }}
            >
              {formatIndianNumber(activeSummary?.totalDieselLiters ?? 0)} L
            </div>
          </div>

          <div>
            <div
              className="text-[11px] font-medium"
              style={{ color: 'var(--ink-muted)' }}
            >
              Tire Health
            </div>
            <div
              className="text-xs sm:text-base font-bold font-mono-tabular mt-0.5 whitespace-nowrap"
              style={{
                color:
                  (activeSummary?.criticalTires ?? 0) > 0
                    ? 'var(--absent)'
                    : (activeSummary?.warningTires ?? 0) > 0
                    ? 'var(--half)'
                    : 'var(--present)',
              }}
            >
              {activeSummary?.healthyTires ?? 0} Good ·{' '}
              {(activeSummary?.criticalTires ?? 0) +
                (activeSummary?.warningTires ?? 0)}{' '}
              Due
            </div>
          </div>

          <div>
            <div
              className="text-[11px] font-medium"
              style={{ color: 'var(--ink-muted)' }}
            >
              Next Oil / Grease
            </div>
            <div
              className="text-xs sm:text-base font-bold font-mono-tabular mt-0.5 truncate"
              style={{ color: 'var(--ink)' }}
            >
              {activeSummary?.nextOilDue
                ? `${activeSummary.nextOilDue.shortLabel} · ${formatKm(
                    activeSummary.nextOilDue.remainingKm
                  )}`
                : 'All Good'}
            </div>
          </div>
        </div>

        <div
          className="mt-4 pt-3 border-t flex items-center justify-between cursor-pointer group"
          style={{ borderColor: 'var(--line)' }}
          onClick={() => onOpenChassis()}
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Disc className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span style={{ color: 'var(--ink)' }}>
              Open Interactive Chassis &amp; Tire Bay
            </span>
          </div>
          <ChevronRight
            className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
            style={{ color: 'var(--ink-faint)' }}
          />
        </div>
      </motion.div>

      {/* Borewise 5 One-Tap Quick Action Tiles */}
      <div className="grid grid-cols-5 gap-2 sm:gap-3">
        {quickButtons.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={q.onClick}
            className="flex flex-col items-center gap-1.5 py-2 px-1 rounded-2xl transition-transform active:scale-95 cursor-pointer group"
          >
            <div
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center border transition-all group-hover:scale-105"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--line)',
                color: 'var(--accent)',
              }}
            >
              {q.icon}
            </div>
            <span
              className="text-[11px] font-semibold text-center leading-tight"
              style={{ color: 'var(--ink-muted)' }}
            >
              {q.label}
            </span>
          </button>
        ))}
      </div>

      {/* Fleet Distance & Diesel Breakdown Card (like Borewise DrillingCard) */}
      <div className="rounded-3xl p-5 liquid-glass space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div
              className="text-xs font-semibold"
              style={{ color: 'var(--ink-muted)' }}
            >
              Fleet Distance · Logged Handovers
            </div>
            <div
              className="text-2xl sm:text-3xl font-extrabold font-mono-tabular mt-1"
              style={{ color: 'var(--ink)' }}
            >
              {formatKm(fleetTotalDistanceKm)}
            </div>
            <div
              className="text-xs mt-0.5"
              style={{ color: 'var(--ink-muted)' }}
            >
              {trips.length} completed round trips · Fleet Avg{' '}
              <strong style={{ color: 'var(--accent)' }}>
                {formatMileage(fleetAvgMileage)}
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenTrips}
            className="text-xs font-semibold hover:underline cursor-pointer shrink-0"
            style={{ color: 'var(--accent)' }}
          >
            Trips &amp; Diesel ›
          </button>
        </div>

        <div className="space-y-2.5">
          {summaries.map((s) => {
            const ratio = Math.min(1, s.totalDistanceKm / maxVehicleKm);
            return (
              <div
                key={s.vehicle.id}
                className="grid grid-cols-[115px_1fr_84px] items-center gap-3 text-xs"
              >
                <span
                  className="font-mono-tabular font-semibold truncate"
                  style={{ color: 'var(--ink)' }}
                >
                  {s.vehicle.reg_number}
                </span>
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
                <span
                  className="text-right font-mono-tabular font-semibold"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {formatKm(s.totalDistanceKm)}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--present-soft)',
              color: 'var(--present)',
            }}
          >
            {onTripCount} On Trip
          </span>
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--half-soft)',
              color: 'var(--half)',
            }}
          >
            {serviceBayCount} Service Bay
          </span>
        </div>
      </div>

      {/* Borewise-style Needs Action List (Top 3 + See all) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2
            className="text-base font-bold"
            style={{ color: 'var(--ink)' }}
          >
            Needs action
          </h2>
          {actionItems.length > TOP_ACTIONS && (
            <button
              type="button"
              onClick={() => setShowAllActions((v) => !v)}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              {showAllActions ? 'Show less' : `See all ${actionItems.length} ›`}
            </button>
          )}
        </div>

        {actionItems.length === 0 ? (
          <div className="rounded-2xl p-4 liquid-glass flex items-center gap-3">
            <CheckCircle2
              className="w-5 h-5 shrink-0"
              style={{ color: 'var(--present)' }}
            />
            <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
              All clear — no overdue tires, oil services, or mileage alerts right
              now.
            </span>
          </div>
        ) : (
          <div className="rounded-3xl liquid-glass overflow-hidden">
            {shownActions.map((act, idx) => {
              const isDanger = act.severity === 'danger';
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={act.onClick}
                  className="w-full flex items-center justify-between gap-3 p-3.5 text-left transition-colors hover:bg-white/5 cursor-pointer"
                  style={{
                    borderTop: idx > 0 ? '1px solid var(--line)' : undefined,
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: isDanger
                          ? 'var(--absent-soft)'
                          : 'var(--half-soft)',
                        color: isDanger ? 'var(--absent)' : 'var(--half)',
                      }}
                    >
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-xs font-bold truncate"
                        style={{ color: 'var(--ink)' }}
                      >
                        {act.title}
                      </div>
                      <div
                        className="text-[11px] font-mono-tabular truncate mt-0.5"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {act.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                      style={{
                        backgroundColor: isDanger
                          ? 'var(--absent-soft)'
                          : 'var(--half-soft)',
                        color: isDanger ? 'var(--absent)' : 'var(--half)',
                      }}
                    >
                      {act.badge}
                    </span>
                    <ChevronRight
                      className="w-4 h-4"
                      style={{ color: 'var(--ink-faint)' }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
