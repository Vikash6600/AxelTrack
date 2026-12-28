import { validDate } from '../../../mobile/src/utils/fleetSync';
import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Route, UserPlus, X } from 'lucide-react';
import type { LogTripInput } from '../../store/useFleetStore';
import type { Driver, RouteMaster, Trip, Vehicle } from '../../types/fleet';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
  todayIsoDate,
} from '../../utils/format';
import { computeTripBenchmarkStatus } from '../../utils/telemetry';
import { TripActionButton } from './TripActionButton';
import { useTripDialogKeyboard } from './useTripDialogKeyboard';

interface QuickTripModalProps {
  isOpen: boolean;
  vehicles: Vehicle[];
  defaultVehicleId: string;
  drivers: Driver[];
  routes: RouteMaster[];
  onClose: () => void;
  onLogTrip: (payload: LogTripInput) => { ok: true; trip: Trip } | { ok: false; error: string };
  onCompleted: (trip: Trip) => void;
}

export const QuickTripModal: React.FC<QuickTripModalProps> = ({
  isOpen,
  vehicles,
  defaultVehicleId,
  drivers,
  routes,
  onClose,
  onLogTrip,
  onCompleted,
}) => {
  const [vehicleId, setVehicleId] = useState(defaultVehicleId);
  const activeVehicle =
    vehicles.find((v) => v.id === vehicleId) ?? vehicles[0];

  const [driverMode, setDriverMode] = useState<'existing' | 'new'>(drivers.length ? 'existing' : 'new');
  const [driverId, setDriverId] = useState<string>(drivers[0]?.id ?? '');
  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverPhone, setNewDriverPhone] = useState('');

  const initialMatchedRoute = routes.find(
    (r) => r.name === activeVehicle?.active_route
  );
  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    initialMatchedRoute?.id ?? 'custom'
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
  const { dialogRef, onKeyDown } = useTripDialogKeyboard(isOpen, onClose);

  const handleVehicleChange = (nextId: string) => {
    setVehicleId(nextId);
    const v = vehicles.find((item) => item.id === nextId);
    if (v) {
      setStartOdo(String(v.current_odometer));
      const matched = routes.find((r) => r.name === v.active_route);
      setSelectedRouteId(matched?.id ?? 'custom');
      setRoute(v.active_route);
      setCompletedAt(todayIsoDate());
      setEndOdo('');
      setDieselLiters('');
      setNotes('');
      setError(null);
    }
  };

  const handleRouteChange = (val: string) => {
    setSelectedRouteId(val);
    if (val !== 'custom') {
      const found = routes.find((r) => r.id === val);
      if (found) setRoute(found.name);
    }
  };

  const startNum = startOdo.trim() ? Number(startOdo) : NaN;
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

  if (!isOpen || !activeVehicle) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!validDate(completedAt)) return setError('Enter a valid handover date (YYYY-MM-DD).');
    if (!Number.isSafeInteger(startNum) || startNum < 0) return setError('Enter a starting odometer in whole kilometres.');
    if (!Number.isSafeInteger(endNum)) return setError('Enter a closing odometer in whole kilometres.');
    const res = onLogTrip({
      vehicle_id: activeVehicle.id,
      driver_id: driverMode === 'existing' ? driverId : undefined,
      new_driver_name: driverMode === 'new' ? newDriverName : undefined,
      new_driver_phone: driverMode === 'new' ? newDriverPhone : undefined,
      route_id: selectedRouteId !== 'custom' ? selectedRouteId : undefined,
      route,
      start_odo: startNum,
      end_odo: Number(endOdo),
      diesel_liters: Number(dieselLiters),
      completed_at: completedAt,
      notes: notes.trim() || undefined,
    });

    if (!res.ok) {
      setError(res.error ?? 'Unable to record trip.');
      return;
    }

    onCompleted(res.trip);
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
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Log trip"
          onKeyDown={onKeyDown}
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 14 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-xl rounded-3xl liquid-glass-elevated overflow-hidden max-h-[90dvh] flex flex-col"
        >
          <div
            className="flex items-center justify-between px-5 py-4 border-b"
            style={{ borderColor: 'var(--line)' }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center"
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
                  Log trip
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close trip form"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form
            noValidate
            onSubmit={handleSubmit}
            onChange={() => { if (error) setError(null); }}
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
                  aria-label="Lorry"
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
                    aria-label="Handover driver"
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
              <div className="relative rounded-xl border focus-within:ring-2 focus-within:ring-cyan-600" style={inputStyle}>
                <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium" aria-hidden="true">
                  <span className="break-words min-w-0">
                    {selectedRouteId === 'custom' ? 'Custom Route Corridor...' : (
                      <>{route} · Target {routes.find(r => r.id === selectedRouteId)?.target_mileage_kml.toFixed(2)} km/L</>
                    )}
                  </span>
                  <span>▾</span>
                </div>
                <select
                  aria-label="Route (Route Master)"
                  value={selectedRouteId}
                  onChange={(e) => handleRouteChange(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                >
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (Target {r.target_mileage_kml.toFixed(2)} km/L)
                    </option>
                  ))}
                  <option value="custom">Custom Route Corridor...</option>
                </select>
              </div>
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

            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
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
                  aria-label="Starting odometer"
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
                  aria-label="Closing odometer"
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
                  min={0.1}
                  step="0.01"
                  aria-label="Diesel filled"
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
                  aria-label="Handover date"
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
                role="alert"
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
              <TripActionButton variant="secondary" onClick={onClose}>Cancel</TripActionButton>
              <TripActionButton type="submit">Complete trip</TripActionButton>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
