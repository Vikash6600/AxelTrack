import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Route, UserPlus, X } from 'lucide-react';
import type { Driver, RouteMaster, Vehicle } from '../../types/fleet';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
  todayIsoDate,
} from '../../utils/format';
import { computeTripBenchmarkStatus } from '../../utils/telemetry';

interface QuickTripModalProps {
  isOpen: boolean;
  vehicles: Vehicle[];
  defaultVehicleId: string;
  drivers: Driver[];
  routes: RouteMaster[];
  onClose: () => void;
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
}

export const QuickTripModal: React.FC<QuickTripModalProps> = ({
  isOpen,
  vehicles,
  defaultVehicleId,
  drivers,
  routes,
  onClose,
  onLogTrip,
}) => {
  const [vehicleId, setVehicleId] = useState(defaultVehicleId);
  const activeVehicle =
    vehicles.find((v) => v.id === vehicleId) ?? vehicles[0];

  const [driverMode, setDriverMode] = useState<'existing' | 'new'>('existing');
  const [driverId, setDriverId] = useState<string>(drivers[0]?.id ?? '');
  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverPhone, setNewDriverPhone] = useState('');

  const initialMatchedRoute = routes.find(
    (r) => r.name === activeVehicle?.active_route
  );
  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    initialMatchedRoute?.id ?? routes[0]?.id ?? 'custom'
  );
  const [route, setRoute] = useState(
    initialMatchedRoute?.name ?? activeVehicle?.active_route ?? ''
  );

  const [startOdo, setStartOdo] = useState<string>(
    String(activeVehicle?.current_odometer ?? 0)
  );
  const [endOdo, setEndOdo] = useState<string>('');
  const [dieselLiters, setDieselLiters] = useState<string>('');
  const [completedAt, setCompletedAt] = useState<string>(todayIsoDate());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !activeVehicle) return null;

  const handleVehicleChange = (nextId: string) => {
    setVehicleId(nextId);
    const v = vehicles.find((item) => item.id === nextId);
    if (v) {
      setStartOdo(String(v.current_odometer));
      const matched = routes.find((r) => r.name === v.active_route);
      if (matched) {
        setSelectedRouteId(matched.id);
        setRoute(matched.name);
      }
    }
  };

  const handleRouteChange = (val: string) => {
    setSelectedRouteId(val);
    if (val !== 'custom') {
      const found = routes.find((r) => r.id === val);
      if (found) setRoute(found.name);
    }
  };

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const res = onLogTrip({
      vehicle_id: activeVehicle.id,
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

    onClose();
  };

  const inputStyle = {
    backgroundColor: 'var(--surface-muted)',
    borderColor: 'var(--line)',
    color: 'var(--ink)',
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 14 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-xl rounded-3xl liquid-glass-elevated overflow-hidden max-h-[90vh] flex flex-col"
        >
          <div
            className="flex items-center justify-between px-5 py-4 border-b"
            style={{ borderColor: 'var(--line)' }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                }}
              >
                <Route className="w-4 h-4" />
              </div>
              <div>
                <h3
                  className="text-sm font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  Log Completed Round Trip
                </h3>
                <p
                  className="text-xs"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Auto-updates odometer, tires, oils &amp; diesel register
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form
            noValidate
            onSubmit={handleSubmit}
            className="p-5 space-y-3.5 overflow-y-auto"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Lorry
                </label>
                <select
                  value={activeVehicle.id}
                  onChange={(e) => handleVehicleChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold font-mono-tabular border rounded-xl focus:outline-none"
                  style={inputStyle}
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.reg_number} · {formatIndianNumber(v.current_odometer)} km
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    className="text-xs font-semibold"
                    style={{ color: 'var(--ink)' }}
                  >
                    Handover Driver
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setDriverMode((m) => (m === 'existing' ? 'new' : 'existing'))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    <UserPlus className="w-3 h-3" />
                    {driverMode === 'existing' ? 'Add New' : 'Existing'}
                  </button>
                </div>

                {driverMode === 'existing' ? (
                  <select
                    value={driverId}
                    onChange={(e) => setDriverId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium border rounded-xl focus:outline-none"
                    style={inputStyle}
                  >
                    {drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={newDriverName}
                    onChange={(e) => setNewDriverName(e.target.value)}
                    placeholder="New driver name"
                    className="w-full px-3 py-2 text-xs border rounded-xl focus:outline-none"
                    style={inputStyle}
                  />
                )}
              </div>
            </div>

            {driverMode === 'new' && (
              <input
                type="text"
                value={newDriverPhone}
                onChange={(e) => setNewDriverPhone(e.target.value)}
                placeholder="New driver phone (+91 ...)"
                className="w-full px-3 py-2 text-xs border rounded-xl focus:outline-none"
                style={inputStyle}
              />
            )}

            <div className="space-y-1.5">
              <label
                className="block text-xs font-semibold"
                style={{ color: 'var(--ink)' }}
              >
                Route (Route Master)
              </label>
              <select
                value={selectedRouteId}
                onChange={(e) => handleRouteChange(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium border rounded-xl focus:outline-none"
                style={inputStyle}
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
                  placeholder="Namakkal → City → Namakkal"
                  className="w-full px-3 py-2 text-xs border rounded-xl focus:outline-none"
                  style={inputStyle}
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  className="block text-[11px] font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Starting Odo (km)
                </label>
                <input
                  type="number"
                  min={0}
                  value={startOdo}
                  onChange={(e) => setStartOdo(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular border rounded-xl focus:outline-none"
                  style={inputStyle}
                />
              </div>
              <div>
                <label
                  className="block text-[11px] font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Closing Odo (km)
                </label>
                <input
                  type="number"
                  min={0}
                  value={endOdo}
                  onChange={(e) => setEndOdo(e.target.value)}
                  placeholder={`> ${formatIndianNumber(
                    activeVehicle.current_odometer
                  )}`}
                  className="w-full px-3 py-2 text-xs font-mono-tabular border rounded-xl focus:outline-none"
                  style={inputStyle}
                />
              </div>
              <div>
                <label
                  className="block text-[11px] font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Diesel Filled (Liters)
                </label>
                <input
                  type="number"
                  min={1}
                  step="0.1"
                  value={dieselLiters}
                  onChange={(e) => {
                    setDieselLiters(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. 920"
                  className="w-full px-3 py-2 text-xs font-mono-tabular border rounded-xl focus:outline-none"
                  style={inputStyle}
                />
              </div>
              <div>
                <label
                  className="block text-[11px] font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Handover Date
                </label>
                <input
                  type="date"
                  value={completedAt}
                  onChange={(e) => setCompletedAt(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular border rounded-xl focus:outline-none"
                  style={inputStyle}
                />
              </div>
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional handover note..."
              className="w-full px-3 py-2 text-xs border rounded-xl focus:outline-none"
              style={inputStyle}
            />

            {validPreview && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border text-xs"
                style={{
                  backgroundColor: 'var(--present-soft)',
                  borderColor: 'var(--line)',
                }}
              >
                <div>
                  <span style={{ color: 'var(--ink-muted)' }}>Distance: </span>
                  <strong
                    className="font-mono-tabular"
                    style={{ color: 'var(--ink)' }}
                  >
                    {formatKm(previewDistance)}
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <strong
                    className="font-mono-tabular"
                    style={{ color: 'var(--present)' }}
                  >
                    {formatMileage(previewMileage)}
                  </strong>
                  {previewBenchmark && previewBenchmark.status !== 'none' && (
                    <span
                      className="text-[10px] font-semibold"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      ({previewBenchmark.label})
                    </span>
                  )}
                </div>
              </div>
            )}

            {error && (
              <div
                className="p-2.5 rounded-xl border text-xs font-medium"
                style={{
                  backgroundColor: 'var(--absent-soft)',
                  borderColor: 'var(--line)',
                  color: 'var(--absent)',
                }}
              >
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold rounded-xl border cursor-pointer"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                  color: 'var(--ink-muted)',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Save Trip &amp; Sync
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
