import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Edit3,
  History,
  Plus,
  Route,
  Search,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  Driver,
  RouteMaster,
  TireHistoryRecord,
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
  formatShortDate,
} from '../../utils/format';
import {
  computeDriverStats,
  computeRouteStats,
  type VehicleFleetSummary,
} from '../../utils/telemetry';

export type MasterTab = 'routes' | 'drivers' | 'lorries' | 'history';

interface MastersPanelProps {
  routes: RouteMaster[];
  drivers: Driver[];
  trips: Trip[];
  vehicles?: Vehicle[];
  tirePositions?: TirePosition[];
  tireHistory?: TireHistoryRecord[];
  activeSubTab?: MasterTab;
  onSubTabChange?: (tab: MasterTab) => void;
  summaries: VehicleFleetSummary[];
  onAddRoute: (input: {
    name: string;
    approx_distance_km: number;
    target_mileage_kml: number;
  }) => void;
  onUpdateRoute: (
    routeId: string,
    input: {
      name: string;
      approx_distance_km: number;
      target_mileage_kml: number;
    }
  ) => void;
  onDeleteRoute: (routeId: string) => void;
  onAddDriver: (input: { name: string; phone: string }) => void;
  onUpdateDriver: (
    driverId: string,
    input: { name: string; phone: string }
  ) => void;
  onSelectVehicle: (vehicleId: string) => void;
  onAddVehicle: () => void;
}

const MastersPanelComponent: React.FC<MastersPanelProps> = ({
  routes,
  drivers,
  trips,
  vehicles = [],
  tirePositions = [],
  tireHistory = [],
  activeSubTab,
  onSubTabChange,
  summaries,
  onAddRoute,
  onUpdateRoute,
  onDeleteRoute,
  onAddDriver,
  onUpdateDriver,
  onSelectVehicle,
  onAddVehicle,
}) => {
  const [internalSubTab, setInternalSubTab] = useState<MasterTab>('lorries');
  const subTab = activeSubTab ?? internalSubTab;
  const setSubTab = (t: MasterTab) => {
    setInternalSubTab(t);
    onSubTabChange?.(t);
  };

  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [routeName, setRouteName] = useState('');
  const [routeDist, setRouteDist] = useState('3500');
  const [routeTarget, setRouteTarget] = useState('4.00');
  const [showRouteForm, setShowRouteForm] = useState(false);

  const [editingDriverId, setEditingDriverId] = useState<string | null>(null);
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('+91 ');
  const [showDriverForm, setShowDriverForm] = useState(false);

  const [historySearch, setHistorySearch] = useState('');
  const [historyVehicleFilter, setHistoryVehicleFilter] = useState('all');

  const filteredTireHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return tireHistory.filter((h) => {
      if (historyVehicleFilter !== 'all' && h.vehicle_id !== historyVehicleFilter) {
        return false;
      }
      if (!q) return true;
      const veh = vehicles.find((v) => v.id === h.vehicle_id);
      return (
        h.brand.toLowerCase().includes(q) ||
        h.tire_type.toLowerCase().includes(q) ||
        (veh?.reg_number.toLowerCase().includes(q) ?? false)
      );
    });
  }, [tireHistory, historySearch, historyVehicleFilter, vehicles]);

  const routeStats = useMemo(
    () => computeRouteStats(routes, trips),
    [routes, trips]
  );
  const driverStats = useMemo(
    () => computeDriverStats(drivers, trips),
    [drivers, trips]
  );

  const handleSaveRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName.trim()) return;
    const payload = {
      name: routeName.trim(),
      approx_distance_km: Number(routeDist) || 1000,
      target_mileage_kml: Number(routeTarget) || 4.0,
    };
    if (editingRouteId) {
      onUpdateRoute(editingRouteId, payload);
    } else {
      onAddRoute(payload);
    }
    setEditingRouteId(null);
    setRouteName('');
    setRouteDist('3500');
    setRouteTarget('4.00');
    setShowRouteForm(false);
  };

  const handleSaveDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverName.trim()) return;
    if (editingDriverId) {
      onUpdateDriver(editingDriverId, {
        name: driverName.trim(),
        phone: driverPhone.trim(),
      });
    } else {
      onAddDriver({ name: driverName.trim(), phone: driverPhone.trim() });
    }
    setEditingDriverId(null);
    setDriverName('');
    setDriverPhone('+91 ');
    setShowDriverForm(false);
  };

  const subTabs: Array<{ id: MasterTab; label: string; icon: React.ReactNode }> = [
    { id: 'lorries', label: 'Lorries', icon: <Truck className="w-3.5 h-3.5" /> },
    { id: 'routes', label: 'Routes', icon: <Route className="w-3.5 h-3.5" /> },
    { id: 'drivers', label: 'Drivers', icon: <UserCheck className="w-3.5 h-3.5" /> },
    { id: 'history', label: 'Tyre History', icon: <History className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="max-w-[1060px] mx-auto space-y-5">
      <div>
        <h1
          className="text-xl sm:text-2xl font-extrabold tracking-tight"
          style={{ color: 'var(--ink)' }}
        >
          Fleet Master Registers
        </h1>
        <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
          Lorries, routes, target km/L benchmarks, drivers &amp; tyre history
        </p>
      </div>

      {/* Sub-navigation with layoutId glass pill */}
      <div
        className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl border"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line)',
        }}
      >
        {subTabs.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className="relative flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              style={{ color: active ? 'var(--ink)' : 'var(--ink-muted)' }}
            >
              {active && (
                <motion.div
                  layoutId="mastersSubTabPill"
                  className="absolute inset-0 rounded-xl"
                  style={{
                    backgroundColor: 'var(--glass-fill)',
                    border: '1px solid var(--glass-edge)',
                  }}
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                />
              )}
              <span className="relative z-10" style={{ color: 'var(--accent)' }}>
                {t.icon}
              </span>
              <span className="relative z-10 truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. ROUTE MASTER */}
      {subTab === 'routes' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              Saved Round-Trip Corridors ({routes.length})
            </span>
            <button
              type="button"
              onClick={() => {
                setEditingRouteId(null);
                setRouteName('');
                setRouteDist('3500');
                setRouteTarget('4.00');
                setShowRouteForm((v) => !v);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Route
            </button>
          </div>

          {showRouteForm && (
            <form
              onSubmit={handleSaveRoute}
              className="p-4 rounded-2xl liquid-glass space-y-3"
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  {editingRouteId ? 'Edit Route' : 'New Route Corridor'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowRouteForm(false)}
                  className="cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                placeholder="e.g. Namakkal → Bengaluru → Hyderabad → Namakkal"
                className="w-full px-3 py-2 text-xs border rounded-xl focus:outline-none"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                  color: 'var(--ink)',
                }}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    className="block text-[10px] font-semibold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Approx Round Distance (km)
                  </label>
                  <input
                    type="number"
                    min={50}
                    value={routeDist}
                    onChange={(e) => setRouteDist(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono-tabular border rounded-xl focus:outline-none"
                    style={{
                      backgroundColor: 'var(--surface-muted)',
                      borderColor: 'var(--line)',
                      color: 'var(--ink)',
                    }}
                  />
                </div>
                <div>
                  <label
                    className="block text-[10px] font-semibold mb-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Target Mileage (km/L)
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    step="0.05"
                    value={routeTarget}
                    onChange={(e) => setRouteTarget(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono-tabular border rounded-xl focus:outline-none"
                    style={{
                      backgroundColor: 'var(--surface-muted)',
                      borderColor: 'var(--line)',
                      color: 'var(--ink)',
                    }}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--on-accent)',
                  }}
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Route
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {routeStats.map((rs) => (
              <div
                key={rs.route.id}
                className="p-4 rounded-2xl liquid-glass space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className="text-xs font-bold"
                      style={{ color: 'var(--ink)' }}
                    >
                      {rs.route.name}
                    </div>
                    <div
                      className="text-[11px] font-mono-tabular mt-0.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      Approx {formatKm(rs.route.approx_distance_km)} · Target{' '}
                      <strong style={{ color: 'var(--accent)' }}>
                        {formatMileage(rs.route.target_mileage_kml)}
                      </strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRouteId(rs.route.id);
                        setRouteName(rs.route.name);
                        setRouteDist(String(rs.route.approx_distance_km));
                        setRouteTarget(String(rs.route.target_mileage_kml));
                        setShowRouteForm(true);
                      }}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{
                        backgroundColor: 'var(--surface-muted)',
                        color: 'var(--ink-muted)',
                      }}
                      title="Edit route"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRoute(rs.route.id)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{
                        backgroundColor: 'var(--surface-muted)',
                        color: 'var(--absent)',
                      }}
                      title="Delete route"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-[11px] font-mono-tabular"
                  style={{
                    borderColor: 'var(--line)',
                    color: 'var(--ink-muted)',
                  }}
                >
                  <span>
                    {rs.tripCount} {rs.tripCount === 1 ? 'trip' : 'trips'} ·{' '}
                    {formatIndianNumber(rs.totalDieselLiters)} L used
                  </span>
                  <span>
                    Actual Avg:{' '}
                    <strong style={{ color: 'var(--ink)' }}>
                      {rs.avgMileage > 0 ? formatMileage(rs.avgMileage) : '—'}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. DRIVER MASTER */}
      {subTab === 'drivers' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              Registered Fleet Drivers ({drivers.length})
            </span>
            <button
              type="button"
              onClick={() => {
                setEditingDriverId(null);
                setDriverName('');
                setDriverPhone('+91 ');
                setShowDriverForm((v) => !v);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Driver
            </button>
          </div>

          {showDriverForm && (
            <form
              onSubmit={handleSaveDriver}
              className="p-4 rounded-2xl liquid-glass space-y-3"
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  {editingDriverId ? 'Edit Driver' : 'Add New Driver'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowDriverForm(false)}
                  className="cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Driver full name"
                  className="px-3 py-2 text-xs border rounded-xl focus:outline-none"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink)',
                  }}
                />
                <input
                  type="text"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  placeholder="+91 98422 ..."
                  className="px-3 py-2 text-xs font-mono-tabular border rounded-xl focus:outline-none"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink)',
                  }}
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--on-accent)',
                  }}
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Driver
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {driverStats.map((stat, idx) => (
              <div
                key={stat.driver.id}
                className="p-4 rounded-2xl liquid-glass flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-7 h-7 rounded-lg border flex items-center justify-center text-xs font-mono-tabular font-bold shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--line)',
                      color: 'var(--accent)',
                    }}
                  >
                    #{idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div
                      className="text-xs font-bold truncate"
                      style={{ color: 'var(--ink)' }}
                    >
                      {stat.driver.name}
                    </div>
                    <div
                      className="text-[11px] font-mono-tabular"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {stat.driver.phone} · {stat.tripCount} trips ·{' '}
                      {formatIndianNumber(stat.totalDieselLiters)} L
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <div
                      className="text-xs font-extrabold font-mono-tabular"
                      style={{ color: 'var(--present)' }}
                    >
                      {formatMileage(stat.avgMileage)}
                    </div>
                    <div
                      className="text-[10px] font-mono-tabular"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {formatKm(stat.totalDistanceKm)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDriverId(stat.driver.id);
                      setDriverName(stat.driver.name);
                      setDriverPhone(stat.driver.phone);
                      setShowDriverForm(true);
                    }}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{
                      backgroundColor: 'var(--surface-muted)',
                      color: 'var(--ink-muted)',
                    }}
                    title="Edit driver"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. LORRY MASTER MATRIX */}
      {subTab === 'lorries' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              Fleet Lorry Health Matrix ({summaries.length})
            </span>
            <button
              type="button"
              onClick={onAddVehicle}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Lorry
            </button>
          </div>

          <div className="space-y-2.5">
            {summaries.map((s) => {
              const meta = getWheelConfigMeta(s.vehicle.wheel_config);
              return (
                <button
                  key={s.vehicle.id}
                  type="button"
                  onClick={() => onSelectVehicle(s.vehicle.id)}
                  className="w-full p-4 rounded-2xl liquid-glass hover:opacity-95 transition-all text-left cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-xs font-extrabold font-mono-tabular"
                        style={{ color: 'var(--ink)' }}
                      >
                        {s.vehicle.reg_number}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded border text-[10px] font-mono-tabular font-bold"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--line)',
                          color: 'var(--accent)',
                        }}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <span
                      className="text-xs font-bold font-mono-tabular"
                      style={{ color: 'var(--ink)' }}
                    >
                      {formatKm(s.vehicle.current_odometer)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-[11px]">
                    <span
                      className="truncate max-w-[260px]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {s.vehicle.active_route}
                    </span>
                    <div className="flex items-center gap-2 font-mono-tabular">
                      <span
                        style={{
                          color:
                            s.criticalTires > 0
                              ? 'var(--absent)'
                              : s.warningTires > 0
                              ? 'var(--half)'
                              : 'var(--present)',
                          fontWeight: 700,
                        }}
                      >
                        Tires: {s.criticalTires} Change / {s.warningTires} Soon
                      </span>
                      <span style={{ color: 'var(--line)' }}>|</span>
                      <span
                        className="font-bold"
                        style={{ color: 'var(--present)' }}
                      >
                        {s.avgMileage > 0 ? formatMileage(s.avgMileage) : '—'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. TYRE HISTORY ARCHIVE */}
      {subTab === 'history' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              Removed Tyres Archive ({filteredTireHistory.length})
            </span>

            {tireHistory.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--line)',
                  }}
                >
                  <Search className="w-3.5 h-3.5" style={{ color: 'var(--ink-muted)' }} />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Search brand, type, lorry..."
                    aria-label="Search removed tyres"
                    className="bg-transparent outline-none text-xs w-36 sm:w-44"
                    style={{ color: 'var(--ink)' }}
                  />
                </div>
                <select
                  value={historyVehicleFilter}
                  onChange={(e) => setHistoryVehicleFilter(e.target.value)}
                  aria-label="Filter tyre history by lorry"
                  className="px-2.5 py-1.5 rounded-xl border text-xs font-semibold outline-none"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink)',
                  }}
                >
                  <option value="all">All Lorries</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.reg_number}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {filteredTireHistory.length === 0 ? (
            <div className="p-5 rounded-2xl liquid-glass text-xs" style={{ color: 'var(--ink-muted)' }}>
              {tireHistory.length === 0
                ? 'No removed tyres archived yet.'
                : 'No removed tyres match the current filter.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTireHistory.map((h) => {
                const veh = vehicles.find((v) => v.id === h.vehicle_id);
                const pos = tirePositions.find((t) => t.id === h.position_id);
                const posLabel =
                  veh && pos
                    ? formatTirePositionName(veh.wheel_config, pos, false)
                    : h.position_id;
                return (
                  <div
                    key={h.id}
                    className="p-4 rounded-2xl liquid-glass flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold font-mono-tabular" style={{ color: 'var(--ink)' }}>
                          {veh?.reg_number ?? 'Lorry'} · {h.brand}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-strong)',
                          }}
                        >
                          {h.tire_type}
                        </span>
                      </div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                        {posLabel} · Removed {formatShortDate(h.removed_date)} ({formatKm(h.fitted_odo)} → {formatKm(h.removed_odo)})
                      </div>
                    </div>
                    <div className="text-xs font-bold font-mono-tabular" style={{ color: 'var(--present)' }}>
                      {formatKm(h.total_km_run)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const MastersPanel = React.memo(MastersPanelComponent);
