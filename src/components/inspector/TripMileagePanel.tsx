import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  Fuel,
  Plus,
  Route,
  UserPlus,
} from 'lucide-react';
import type { Driver, RouteMaster, Trip, Vehicle } from '../../types/fleet';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
  formatShortDate,
  todayIsoDate,
} from '../../utils/format';
import {
  computeDriverStats,
  computeTripBenchmarkStatus,
} from '../../utils/telemetry';

interface TripMileagePanelProps {
  vehicle: Vehicle;
  drivers: Driver[];
  routes: RouteMaster[];
  allTrips: Trip[];
  onLogTrip: (payload: {
    vehicle_id: string;
    driver_id?: string;
    new_driver_name?: string;
    new_driver_phone?: string;
    route_id?: string;
    route: string;
    start_odo: number;
    end_odo: number;
    diesel_liters: number;
    completed_at: string;
    notes?: string;
  }) => { ok: boolean; error?: string };
  onSelectTrip: (trip: Trip) => void;
  onOpenDieselMaster: () => void;
}

export const TripMileagePanel: React.FC<TripMileagePanelProps> = ({
  vehicle,
  drivers,
  routes,
  allTrips,
  onLogTrip,
  onSelectTrip,
  onOpenDieselMaster,
}) => {
  const [driverMode, setDriverMode] = useState<'existing' | 'new'>('existing');
  const [driverId, setDriverId] = useState<string>(drivers[0]?.id ?? '');
  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverPhone, setNewDriverPhone] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    routes.find((r) => r.name === vehicle.active_route)?.id ?? 'custom'
  );
  const [route, setRoute] = useState(vehicle.active_route);
  const [startOdo, setStartOdo] = useState<string>(
    String(vehicle.current_odometer)
  );
  const [endOdo, setEndOdo] = useState<string>('');
  const [dieselLiters, setDieselLiters] = useState<string>('');
  const [completedAt, setCompletedAt] = useState<string>(todayIsoDate());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [tripScope, setTripScope] = useState<'vehicle' | 'fleet'>('vehicle');

  useEffect(() => {
    setStartOdo(String(vehicle.current_odometer));
    setEndOdo('');
    setDieselLiters('');
    setError(null);
  }, [vehicle.id, vehicle.current_odometer]);

  useEffect(() => {
    const matched = routes.find((r) => r.name === vehicle.active_route);
    setSelectedRouteId(matched?.id ?? 'custom');
    setRoute(vehicle.active_route);
    setSuccessMsg(null);
  }, [vehicle.id, routes]);

  const startNum = Number(startOdo);
  const endNum = Number(endOdo);
  const dieselNum = Number(dieselLiters);
  const validPreview =
    Number.isFinite(startNum) &&
    Number.isFinite(endNum) &&
    endNum > startNum &&
    Number.isFinite(dieselNum) &&
    dieselNum > 0;
  const previewDistance = validPreview ? endNum - startNum : 0;
  const previewMileage = validPreview ? previewDistance / dieselNum : 0;

  const previewBenchmark = useMemo(() => {
    if (!validPreview) return null;
    return computeTripBenchmarkStatus(
      {
        avg_mileage: previewMileage,
        route_id: selectedRouteId !== 'custom' ? selectedRouteId : undefined,
        route,
      },
      routes
    );
  }, [validPreview, previewMileage, selectedRouteId, route, routes]);

  const driverStats = useMemo(
    () => computeDriverStats(drivers, allTrips),
    [drivers, allTrips]
  );
  const maxDriverMileage = useMemo(
    () => Math.max(1, ...driverStats.map((d) => d.avgMileage)),
    [driverStats]
  );
  const driverMap = useMemo(
    () => new Map(drivers.map((d) => [d.id, d])),
    [drivers]
  );

  const visibleTrips =
    tripScope === 'vehicle'
      ? allTrips.filter((t) => t.vehicle_id === vehicle.id)
      : allTrips;

  const handleRouteDropdownChange = (val: string) => {
    setSelectedRouteId(val);
    if (val !== 'custom') {
      const found = routes.find((r) => r.id === val);
      if (found) setRoute(found.name);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const res = onLogTrip({
      vehicle_id: vehicle.id,
      driver_id: driverMode === 'existing' ? driverId : undefined,
      new_driver_name: driverMode === 'new' ? newDriverName : undefined,
      new_driver_phone: driverMode === 'new' ? newDriverPhone : undefined,
      route_id: selectedRouteId !== 'custom' ? selectedRouteId : undefined,
      route,
      start_odo: Number(startOdo),
      end_odo: Number(endOdo),
      diesel_liters: Number(dieselLiters),
      completed_at: completedAt || todayIsoDate(),
      notes: notes.trim() || undefined,
    });

    if (!res.ok) {
      setError(res.error ?? 'Unable to record trip.');
      return;
    }

    setSuccessMsg(
      `Trip recorded (+${formatKm(
        Number(endOdo) - Number(startOdo)
      )}). Master odometer, tires, oils & diesel ledger synced!`
    );
    setDriverMode('existing');
    setNewDriverName('');
    setNewDriverPhone('');
    setEndOdo('');
    setDieselLiters('');
    setNotes('');
  };

  return (
    <div className="space-y-4">
      {/* Handover Trip Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="p-4 rounded-2xl bg-[#F5F8F6] border border-[#E2ECE7] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0A1F16]">
              Log Completed Round Trip
            </h3>
            <p className="text-[11px] text-[#4A6659]">
              Full-tank handover · Auto-updates odometer, tires, oils &amp;
              diesel master
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-white border border-[#E2ECE7] text-[10px] font-mono-tabular font-semibold text-[#059669]">
            {vehicle.reg_number}
          </span>
        </div>

        {/* Driver Selection or Add New */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-[#0A1F16]">
              Handover Driver
            </label>
            <button
              type="button"
              onClick={() =>
                setDriverMode((m) => (m === 'existing' ? 'new' : 'existing'))
              }
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] hover:underline cursor-pointer"
            >
              <UserPlus className="w-3 h-3" />
              {driverMode === 'existing' ? 'Add New Driver' : 'Select Existing'}
            </button>
          </div>

          {driverMode === 'existing' ? (
            <select
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-white border border-[#E2ECE7] rounded-xl focus:outline-none focus:border-[#059669]"
            >
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.phone})
                </option>
              ))}
            </select>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newDriverName}
                onChange={(e) => setNewDriverName(e.target.value)}
                placeholder="Driver full name"
                className="px-3 py-2 text-xs bg-white border border-[#E2ECE7] rounded-xl focus:outline-none focus:border-[#059669]"
              />
              <input
                type="text"
                value={newDriverPhone}
                onChange={(e) => setNewDriverPhone(e.target.value)}
                placeholder="Phone (+91 ...)"
                className="px-3 py-2 text-xs bg-white border border-[#E2ECE7] rounded-xl focus:outline-none focus:border-[#059669]"
              />
            </div>
          )}
        </div>

        {/* Route Master Picker + Custom Input */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#0A1F16]">
            Route (from Route Master or Custom)
          </label>
          <select
            value={selectedRouteId}
            onChange={(e) => handleRouteDropdownChange(e.target.value)}
            className="w-full px-3 py-2 text-xs font-medium bg-white border border-[#E2ECE7] rounded-xl focus:outline-none focus:border-[#059669]"
          >
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} (Target {r.target_mileage_kml.toFixed(2)} km/L)
              </option>
            ))}
            <option value="custom">Custom Route Corridor...</option>
          </select>

          {selectedRouteId === 'custom' && (
            <input
              type="text"
              value={route}
              onChange={(e) => setRoute(e.target.value)}
              placeholder="e.g. Namakkal → Delhi → Madurai → Namakkal"
              className="w-full px-3 py-2 text-xs bg-white border border-[#E2ECE7] rounded-xl focus:outline-none focus:border-[#059669]"
            />
          )}
        </div>

        {/* Odometer & Diesel Inputs */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#0A1F16] mb-1">
              Starting Odo (km)
            </label>
            <input
              type="number"
              min={0}
              value={startOdo}
              onChange={(e) => setStartOdo(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#E2ECE7] rounded-xl focus:outline-none focus:border-[#059669]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0A1F16] mb-1">
              Closing Odo (km)
            </label>
            <input
              type="number"
              min={0}
              value={endOdo}
              onChange={(e) => setEndOdo(e.target.value)}
              placeholder={`> ${formatIndianNumber(vehicle.current_odometer)}`}
              className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#E2ECE7] rounded-xl focus:outline-none focus:border-[#059669]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0A1F16] mb-1">
              Diesel Filled (Liters)
            </label>
            <input
              type="number"
              min={1}
              step="0.1"
              value={dieselLiters}
              onChange={(e) => setDieselLiters(e.target.value)}
              placeholder="e.g. 920"
              className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#E2ECE7] rounded-xl focus:outline-none focus:border-[#059669]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0A1F16] mb-1">
              Handover Date
            </label>
            <input
              type="date"
              value={completedAt}
              onChange={(e) => setCompletedAt(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#E2ECE7] rounded-xl focus:outline-none focus:border-[#059669]"
            />
          </div>
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional handover note (e.g. Full tank topped at Sankari)"
          className="w-full px-3 py-2 text-xs bg-white border border-[#E2ECE7] rounded-xl focus:outline-none focus:border-[#059669]"
        />

        {/* Live Calculation Preview */}
        {validPreview && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs">
            <div>
              <span className="text-[#4A6659]">Distance: </span>
              <span className="font-mono-tabular font-bold text-[#0A1F16]">
                {formatKm(previewDistance)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular font-bold text-[#059669]">
                {formatMileage(previewMileage)}
              </span>
              {previewBenchmark && previewBenchmark.status !== 'none' && (
                <span className="text-[10px] font-semibold text-[#4A6659]">
                  ({previewBenchmark.label})
                </span>
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#059669]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Save Trip &amp; Sync Odometer
        </button>
      </form>

      {/* Driver-Wise Mileage Analytics with visual scaleX bars */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4A6659]">
            <Award className="w-3.5 h-3.5 text-[#059669]" />
            Driver Mileage Leaderboard
          </h4>
          <span className="text-[11px] font-mono-tabular text-[#4A6659]">
            Fleet-wide
          </span>
        </div>

        <div className="space-y-2">
          {driverStats.map((stat, idx) => {
            const ratio = Math.min(1, stat.avgMileage / maxDriverMileage);
            return (
              <div
                key={stat.driver.id}
                className="p-3 rounded-xl bg-white border border-[#E2ECE7] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-mono-tabular font-bold shrink-0 ${
                        idx === 0
                          ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                          : 'bg-[#F5F8F6] text-[#4A6659] border border-[#E2ECE7]'
                      }`}
                    >
                      #{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0A1F16] truncate">
                        {stat.driver.name}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-[#4A6659]">
                        {stat.tripCount} trips · {formatKm(stat.totalDistanceKm)}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold font-mono-tabular text-[#059669]">
                      {formatMileage(stat.avgMileage)}
                    </div>
                    <div className="text-[10px] font-mono-tabular text-[#4A6659]">
                      Best {formatMileage(stat.bestMileage)}
                    </div>
                  </div>
                </div>

                <div className="w-full h-1.5 rounded-full bg-[#F5F8F6] overflow-hidden">
                  <motion.div
                    className="h-full w-full rounded-full bg-[#10B981]"
                    style={{ transformOrigin: 'left' }}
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

      {/* Recent Handover Trips */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4A6659]">
            <Route className="w-3.5 h-3.5 text-[#059669]" />
            Recent Trips (Tap for Full Details)
          </h4>

          <div className="flex items-center gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-[#F5F8F6] border border-[#E2ECE7] text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => setTripScope('vehicle')}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${
                  tripScope === 'vehicle'
                    ? 'bg-white text-[#0A1F16] shadow-xs'
                    : 'text-[#4A6659]'
                }`}
              >
                This Lorry
              </button>
              <button
                type="button"
                onClick={() => setTripScope('fleet')}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${
                  tripScope === 'fleet'
                    ? 'bg-white text-[#0A1F16] shadow-xs'
                    : 'text-[#4A6659]'
                }`}
              >
                All Fleet
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenDieselMaster}
              className="text-[11px] font-semibold text-[#059669] hover:underline cursor-pointer"
            >
              Open Full Register
            </button>
          </div>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {visibleTrips.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-[#F5F8F6] border border-[#E2ECE7] text-xs text-[#4A6659]">
              No completed handover trips recorded for this lorry yet.
            </div>
          ) : (
            visibleTrips.slice(0, 6).map((trip) => {
              const drv = driverMap.get(trip.driver_id);
              return (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => onSelectTrip(trip)}
                  className="w-full p-3 rounded-xl bg-white border border-[#E2ECE7] hover:border-[#059669] text-left text-xs space-y-1 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0A1F16] truncate">
                      {trip.route}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular font-bold text-[#059669] shrink-0">
                      <Fuel className="w-3 h-3" />
                      {formatMileage(trip.avg_mileage)}
                      <ArrowUpRight className="w-3 h-3 text-[#4A6659] group-hover:text-[#059669]" />
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4A6659]">
                    <span>
                      Driver:{' '}
                      <strong className="text-[#0A1F16]">
                        {drv?.name ?? 'Unknown'}
                      </strong>{' '}
                      · {formatShortDate(trip.completed_at)}
                    </span>
                    <span className="font-mono-tabular">
                      {formatKm(trip.distance_km)} / {trip.diesel_liters} L
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
