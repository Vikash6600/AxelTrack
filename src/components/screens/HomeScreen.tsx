import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Plus,
  Truck,
} from 'lucide-react';
import { useHomeSections } from '../../store/homeSectionsStore';
import type {
  Driver,
  OilService,
  RouteMaster,
  TirePosition,
  Trip,
  Vehicle,
} from '../../types/fleet';
import {
  formatTirePositionName,
  getWheelConfigMeta,
} from '../../utils/axleLayouts';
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
  drivers: Driver[];
  summaries: VehicleFleetSummary[];
  tires: TirePosition[];
  oils: OilService[];
  trips: Trip[];
  routes: RouteMaster[];
  fleetAvgMileage: number;
  fleetTotalDieselLiters: number;
  fleetTotalDistanceKm: number;
  onSelectVehicle: (vehicleId: string) => void;
  onOpenManage: (sub: 'tyre' | 'oil', tire?: TirePosition) => void;
  onOpenInsights: () => void;
  onOpenTrips: () => void;
  onOpenLastTrip?: (trip: Trip) => void;
  onQuickTrip: () => void;
}

interface FleetActionItem {
  id: string;
  severity: 'danger' | 'warning';
  title: string;
  subtitle: string;
  badge: string;
  onClick: () => void;
}

const TOP_ACTIONS = 3;

export const HomeScreen: React.FC<HomeScreenProps> = ({
  vehicles,
  drivers,
  summaries,
  tires,
  oils,
  trips,
  routes,
  fleetAvgMileage,
  fleetTotalDieselLiters,
  fleetTotalDistanceKm,
  onSelectVehicle,
  onOpenManage,
  onOpenInsights,
  onOpenTrips,
  onOpenLastTrip,
  onQuickTrip,
}) => {
  const { sections } = useHomeSections();
  const [showAllActions, setShowAllActions] = useState(false);

  const onTripCount = vehicles.filter((v) => v.status === 'On Trip').length;
  const serviceBayCount = vehicles.filter((v) => v.status === 'Service Bay').length;

  const alertCounts = useMemo(() => {
    const tiresDue = summaries.reduce((s, f) => s + f.tireAlerts, 0);
    const oilsDue = summaries.reduce((s, f) => s + f.oilAlerts, 0);
    return { tiresDue, oilsDue };
  }, [summaries]);

  const actionItems = useMemo<FleetActionItem[]>(() => {
    const items: FleetActionItem[] = [];
    const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));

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
        badge: tel.health === 'critical' ? 'Change' : 'Soon',
        onClick: () => {
          onSelectVehicle(veh.id);
          onOpenManage('tyre', tire);
        },
      });
    }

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
        subtitle: `${formatKm(tel.kmRun)} / ${formatKm(oil.interval_km)}`,
        badge: tel.health === 'critical' ? 'Overdue' : 'Due Soon',
        onClick: () => {
          onSelectVehicle(veh.id);
          onOpenManage('oil');
        },
      });
    }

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
        badge: 'Fuel Check',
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
    onOpenManage,
    onOpenTrips,
  ]);

  const shownActions = showAllActions
    ? actionItems
    : actionItems.slice(0, TOP_ACTIONS);

  // 3 uniform Quick Actions matching Fleet Telemetry workflow
  const quickButtons = [
    {
      label: 'Log Trip',
      icon: <Plus className="w-5 h-5" />,
      onClick: onQuickTrip,
    },
    {
      label: 'Chassis',
      icon: <Truck className="w-5 h-5" />,
      onClick: () => onOpenManage('tyre'),
    },
    {
      label: 'Insights',
      icon: <BarChart3 className="w-5 h-5" />,
      onClick: onOpenInsights,
    },
  ];

  const lastTrip = trips[0];
  const lastTripVeh = lastTrip
    ? vehicles.find((v) => v.id === lastTrip.vehicle_id)
    : undefined;
  const lastTripDriver = lastTrip
    ? drivers.find((d) => d.id === lastTrip.driver_id)
    : undefined;

  return (
    <div className="max-w-[780px] mx-auto space-y-5">
      <h1
        className="text-2xl sm:text-3xl font-extrabold tracking-tight"
        style={{ color: 'var(--ink)' }}
      >
        Truck at glance
      </h1>

      {/* 1. Ocean Cyan Contrast Hero Card */}
      {sections.heroMileage && (
        <motion.button
          type="button"
          onClick={onOpenInsights}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full text-left rounded-[26px] p-5 cursor-pointer transition-transform active:scale-[0.99]"
          style={{
            background:
              'linear-gradient(135deg, var(--hero-start) 0%, var(--hero-end) 100%)',
            color: '#F8FAFC',
            boxShadow:
              '0 18px 36px -12px rgba(12, 74, 110, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div
                className="text-[10px] font-bold uppercase tracking-wider"
                style={{ color: 'rgba(186, 230, 253, 0.84)' }}
              >
                Fleet Efficiency · {vehicles.length} Lorries
              </div>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="text-3xl sm:text-4xl font-extrabold font-mono-tabular">
                  {fleetAvgMileage > 0 ? fleetAvgMileage.toFixed(2) : '—'}
                </span>
                <span
                  className="text-sm font-semibold"
                  style={{ color: 'rgba(186, 230, 253, 0.86)' }}
                >
                  km/L
                </span>
              </div>
            </div>

            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.12)',
                borderColor: 'rgba(255, 255, 255, 0.16)',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {onTripCount} Trip · {serviceBayCount} Bay
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 mt-4">
            <div
              className="rounded-2xl p-2.5 border"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.12)',
                borderColor: 'rgba(255, 255, 255, 0.14)',
              }}
            >
              <div
                className="text-[10px]"
                style={{ color: 'rgba(186, 230, 253, 0.82)' }}
              >
                Distance
              </div>
              <div className="text-xs sm:text-sm font-bold font-mono-tabular mt-0.5">
                {formatKm(fleetTotalDistanceKm)}
              </div>
            </div>

            <div
              className="rounded-2xl p-2.5 border"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.12)',
                borderColor: 'rgba(255, 255, 255, 0.14)',
              }}
            >
              <div
                className="text-[10px]"
                style={{ color: 'rgba(186, 230, 253, 0.82)' }}
              >
                Diesel
              </div>
              <div className="text-xs sm:text-sm font-bold font-mono-tabular text-emerald-300 mt-0.5">
                {formatIndianNumber(fleetTotalDieselLiters)} L
              </div>
            </div>

            <div
              className="rounded-2xl p-2.5 border"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.12)',
                borderColor: 'rgba(255, 255, 255, 0.14)',
              }}
            >
              <div
                className="text-[10px]"
                style={{ color: 'rgba(186, 230, 253, 0.82)' }}
              >
                Alerts
              </div>
              <div className="text-xs sm:text-sm font-bold font-mono-tabular text-amber-300 mt-0.5">
                {alertCounts.tiresDue}T · {alertCounts.oilsDue} Oil
              </div>
            </div>
          </div>
        </motion.button>
      )}

      {/* 2. 3 Uniform Quick Actions */}
      {sections.quickActions && (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {quickButtons.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={q.onClick}
              className="flex flex-col items-center gap-1.5 py-1.5 rounded-2xl transition-transform active:scale-95 cursor-pointer group"
            >
              <div
                className="w-13 h-13 sm:w-14 sm:h-14 rounded-[18px] liquid-glass flex items-center justify-center transition-transform group-hover:scale-105"
                style={{ color: 'var(--accent)' }}
              >
                {q.icon}
              </div>
              <span
                className="text-[11px] font-semibold"
                style={{ color: 'var(--ink-muted)' }}
              >
                {q.label}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* 3. Fleet Lorries Card */}
      {sections.fleetLorries && (
        <div className="rounded-[24px] p-4 sm:p-5 liquid-glass space-y-2">
          <div className="flex items-center justify-between">
            <span
              className="text-[11px] font-extrabold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              Fleet Lorries
            </span>
            <button
              type="button"
              onClick={() => onOpenManage('tyre')}
              className="text-xs font-bold cursor-pointer"
              style={{ color: 'var(--accent-strong)' }}
            >
              Inspect ›
            </button>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {summaries.map((s) => {
              const meta = getWheelConfigMeta(s.vehicle.wheel_config);
              const badge =
                s.vehicle.status === 'On Trip'
                  ? { bg: 'var(--present-soft)', fg: 'var(--present)', label: 'Trip' }
                  : s.vehicle.status === 'Service Bay'
                  ? { bg: 'var(--half-soft)', fg: 'var(--half)', label: 'Bay' }
                  : { bg: 'var(--surface-muted)', fg: 'var(--ink-muted)', label: 'Idle' };

              return (
                <button
                  key={s.vehicle.id}
                  type="button"
                  onClick={() => {
                    onSelectVehicle(s.vehicle.id);
                    onOpenManage('tyre');
                  }}
                  className="w-full flex items-center justify-between py-2.5 text-left cursor-pointer hover:opacity-80"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-xs font-bold font-mono-tabular"
                        style={{ color: 'var(--ink)' }}
                      >
                        {s.vehicle.reg_number}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded-md text-[9px] font-bold"
                        style={{
                          backgroundColor: 'var(--surface-muted)',
                          color: 'var(--ink-muted)',
                        }}
                      >
                        {meta.badge}
                      </span>
                    </div>
                    <div
                      className="text-[11px] font-mono-tabular mt-0.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {formatKm(s.vehicle.current_odometer)} ·{' '}
                      <span
                        className="font-bold"
                        style={{ color: 'var(--present)' }}
                      >
                        {s.avgMileage > 0 ? formatMileage(s.avgMileage) : '—'}
                      </span>
                    </div>
                  </div>

                  <span
                    className="px-2.5 py-1 rounded-full text-[10px] font-bold"
                    style={{ backgroundColor: badge.bg, color: badge.fg }}
                  >
                    {badge.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Needs Action */}
      {sections.needsAction && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2
              className="text-base font-extrabold"
              style={{ color: 'var(--ink)' }}
            >
              Needs action
            </h2>
            {actionItems.length > TOP_ACTIONS && (
              <button
                type="button"
                onClick={() => setShowAllActions((v) => !v)}
                className="text-xs font-bold cursor-pointer"
                style={{ color: 'var(--accent-strong)' }}
              >
                {showAllActions ? 'Show less' : `See all ${actionItems.length} ›`}
              </button>
            )}
          </div>

          {actionItems.length === 0 ? (
            <div className="rounded-[22px] p-4 liquid-glass flex items-center gap-3">
              <CheckCircle2
                className="w-5 h-5 shrink-0"
                style={{ color: 'var(--present)' }}
              />
              <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                All clear — no overdue tyres, oil services, or mileage alerts.
              </span>
            </div>
          ) : (
            <div
              className="rounded-[22px] liquid-glass divide-y overflow-hidden"
              style={{ borderColor: 'var(--line)' }}
            >
              {shownActions.map((act) => {
                const isDanger = act.severity === 'danger';
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={act.onClick}
                    className="w-full flex items-center justify-between gap-3 p-3.5 text-left cursor-pointer hover:opacity-85"
                  >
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

                    <span
                      className="px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0"
                      style={{
                        backgroundColor: isDanger
                          ? 'var(--absent-soft)'
                          : 'var(--half-soft)',
                        color: isDanger ? 'var(--absent)' : 'var(--half)',
                      }}
                    >
                      {act.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. Last Handover Strip */}
      {sections.lastHandover && lastTrip && (
        <button
          type="button"
          onClick={() =>
            onOpenLastTrip ? onOpenLastTrip(lastTrip) : onOpenTrips()
          }
          className="w-full rounded-[20px] p-3.5 liquid-glass flex items-center justify-between text-left cursor-pointer hover:opacity-90"
        >
          <div className="min-w-0">
            <div
              className="text-[10px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              Last Handover
            </div>
            <div
              className="text-xs font-bold truncate mt-0.5"
              style={{ color: 'var(--ink)' }}
            >
              {lastTripVeh?.reg_number ?? 'Lorry'} ·{' '}
              {lastTripDriver?.name ?? 'Driver'} ·{' '}
              <span style={{ color: 'var(--present)' }}>
                {formatMileage(lastTrip.avg_mileage)}
              </span>
            </div>
          </div>
          <ChevronRight
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--accent-strong)' }}
          />
        </button>
      )}
    </div>
  );
};
