import React, { useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  FileText,
  Fuel,
  Gauge,
  Pencil,
  Route,
  Truck,
  User,
  X,
} from 'lucide-react';
import type { Driver, RouteMaster, Trip, Vehicle } from '../../types/fleet';
import { getWheelConfigMeta } from '../../utils/axleLayouts';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
  formatShortDate,
} from '../../utils/format';
import { computeTripBenchmarkStatus } from '../../utils/telemetry';
import { TripActionButton } from './TripActionButton';
import { useTripDialogKeyboard } from './useTripDialogKeyboard';

interface TripDetailModalProps {
  trip: Trip;
  vehicle?: Vehicle;
  driver?: Driver;
  routes: RouteMaster[];
  onClose: () => void;
  onDone: () => void;
  onUpdate?: (values: { end_odo: number; diesel_liters: number }) =>
    { ok: true; trip: Trip } | { ok: false; error: string };
}

export const TripDetailModal: React.FC<TripDetailModalProps> = ({
  trip,
  vehicle,
  driver,
  routes,
  onClose,
  onDone,
  onUpdate,
}) => {
  const [editing, setEditing] = useState(false);
  const [endOdo, setEndOdo] = useState('');
  const [dieselLiters, setDieselLiters] = useState('');
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const closingInputRef = useRef<HTMLInputElement>(null);
  const pencilRef = useRef<HTMLButtonElement>(null);
  const { dialogRef, onKeyDown } = useTripDialogKeyboard(true, handleClose);

  React.useLayoutEffect(() => {
    if (editing) closingInputRef.current?.focus();
  }, [editing]);

  function cancelEdit() {
    setEditing(false);
    setError(null);
    requestAnimationFrame(() => pencilRef.current?.focus());
  }

  function handleClose() {
    if (editing) cancelEdit();
    else onClose();
  }

  function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onUpdate) return;

    const end_odo = Number(endOdo);
    const diesel_liters = Number(dieselLiters);
    if (!Number.isSafeInteger(end_odo) || end_odo <= trip.start_odo) {
      setError('Enter a closing odometer greater than the start, in whole kilometres.');
      return;
    }
    if (!Number.isFinite(diesel_liters) || diesel_liters <= 0) {
      setError('Enter a diesel amount greater than zero.');
      return;
    }
    const result = onUpdate({ end_odo, diesel_liters });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    cancelEdit();
  }

  const benchmark = computeTripBenchmarkStatus(trip, routes);
  const wheelMeta = vehicle ? getWheelConfigMeta(vehicle.wheel_config) : null;

  const benchStyle =
    benchmark.status === 'above'
      ? { bg: 'var(--present-soft)', text: 'var(--present)' }
      : benchmark.status === 'low'
      ? { bg: 'var(--absent-soft)', text: 'var(--absent)' }
      : { bg: 'var(--surface-muted)', text: 'var(--ink-muted)' };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
        onClick={handleClose}
      >
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onKeyDown={onKeyDown}
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl liquid-glass-elevated overflow-hidden"
        >
          <div
            className="flex items-center justify-between gap-2 px-5 py-4 border-b"
            style={{ borderColor: 'var(--line)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--line)',
                  color: 'var(--accent)',
                }}
              >
                <Route className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3
                  id={titleId}
                  className="text-sm font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  {editing ? 'Edit trip' : 'Trip preview'}
                </h3>
                <p
                  className="text-xs break-words"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {trip.route}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              {onUpdate && !editing && (
                <button
                  ref={pencilRef}
                  type="button"
                  onClick={() => {
                    setEndOdo(String(trip.end_odo));
                    setDieselLiters(String(trip.diesel_liters));
                    setEditing(true);
                  }}
                  className="grid h-11 w-11 place-items-center rounded-xl liquid-glass cursor-pointer"
                  style={{ color: 'var(--accent-strong)' }}
                  aria-label="Edit trip"
                  title="Edit trip"
                >
                  <Pencil aria-hidden="true" className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleClose}
                className="grid h-11 w-11 place-items-center rounded-xl cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
                aria-label={editing ? 'Cancel editing' : 'Close trip preview'}
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>

          {editing ? (
            <form onSubmit={saveEdit} className="min-h-0 overflow-y-auto p-5 space-y-4">
              <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                Start odometer · {formatKm(trip.start_odo)}
              </p>
              <label className="block space-y-1 text-sm" style={{ color: 'var(--ink)' }}>
                <span>Closing odometer (km)</span>
                <input
                  ref={closingInputRef}
                  type="number"
                  inputMode="numeric"
                  value={endOdo}
                  onChange={(event) => { setEndOdo(event.target.value); setError(null); }}
                  className="block w-full rounded-xl border px-3 py-2.5"
                  style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--line)' }}
                  required
                />
              </label>
              <label className="block space-y-1 text-sm" style={{ color: 'var(--ink)' }}>
                <span>Diesel filled (L)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.1}
                  step="0.01"
                  value={dieselLiters}
                  onChange={(event) => { setDieselLiters(event.target.value); setError(null); }}
                  className="block w-full rounded-xl border px-3 py-2.5"
                  style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--line)' }}
                  required
                />
              </label>
              {error && <p role="alert" className="text-sm" style={{ color: 'var(--absent)' }}>{error}</p>}
              <div className="flex justify-end gap-2">
                <TripActionButton variant="secondary" onClick={cancelEdit}>Cancel</TripActionButton>
                <TripActionButton type="submit">Save changes</TripActionButton>
              </div>
            </form>
          ) : (
            <div className="min-h-0 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-2 min-[480px]:grid-cols-3 gap-2.5">
                <div
                  className="p-3 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    borderColor: 'var(--line)',
                  }}
                >
                  <div
                    className="text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Distance
                  </div>
                  <div
                    className="text-base font-extrabold font-mono-tabular mt-1"
                    style={{ color: 'var(--ink)' }}
                  >
                    {formatKm(trip.distance_km)}
                  </div>
                </div>
                <div
                  className="p-3 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    borderColor: 'var(--line)',
                  }}
                >
                  <div
                    className="text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Diesel filled
                  </div>
                  <div
                    className="text-base font-extrabold font-mono-tabular mt-1"
                    style={{ color: 'var(--ink)' }}
                  >
                    {formatIndianNumber(trip.diesel_liters)} L
                  </div>
                </div>
                <div
                  className="p-3 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--present-soft)',
                    borderColor: 'var(--line)',
                  }}
                >
                  <div
                    className="text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--present)' }}
                  >
                    Mileage
                  </div>
                  <div
                    className="text-base font-extrabold font-mono-tabular mt-1"
                    style={{ color: 'var(--present)' }}
                  >
                    {formatMileage(trip.avg_mileage)}
                  </div>
                </div>
              </div>

              <div
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs"
                style={{
                  backgroundColor: benchStyle.bg,
                  borderColor: 'var(--line)',
                  color: benchStyle.text,
                }}
              >
                <div className="flex items-center gap-2 font-semibold">
                  <Fuel className="w-3.5 h-3.5" />
                  <span>{benchmark.label}</span>
                </div>
                {benchmark.targetKml !== null && (
                  <span className="font-mono-tabular font-bold">
                    Route Target: {formatMileage(benchmark.targetKml)}
                  </span>
                )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div
                className="p-3 rounded-xl border"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                }}
              >
                <div
                  className="flex items-center gap-1.5 text-[11px] font-medium"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <Truck className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  Lorry
                </div>
                <div
                  className="font-bold font-mono-tabular mt-1"
                  style={{ color: 'var(--ink)' }}
                >
                  {vehicle?.reg_number ?? 'Unknown'}{' '}
                  {wheelMeta ? `· ${wheelMeta.badge}` : ''}
                </div>
                {vehicle?.model_name && (
                  <div
                    className="text-[11px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {vehicle.model_name}
                  </div>
                )}
              </div>

              <div
                className="p-3 rounded-xl border"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                }}
              >
                <div
                  className="flex items-center gap-1.5 text-[11px] font-medium"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <User className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  Handover Driver
                </div>
                <div
                  className="font-bold mt-1"
                  style={{ color: 'var(--ink)' }}
                >
                  {driver?.name ?? 'Unknown Driver'}
                </div>
                <div
                  className="text-[11px] font-mono-tabular"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {driver?.phone ?? '—'}
                </div>
              </div>

              <div
                className="p-3 rounded-xl border"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                }}
              >
                <div
                  className="flex items-center gap-1.5 text-[11px] font-medium"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <Gauge className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  Odometer Reading
                </div>
                <div
                  className="font-bold font-mono-tabular mt-1"
                  style={{ color: 'var(--ink)' }}
                >
                  {formatIndianNumber(trip.start_odo)} →{' '}
                  {formatIndianNumber(trip.end_odo)} km
                </div>
              </div>

              <div
                className="p-3 rounded-xl border"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                }}
              >
                <div
                  className="flex items-center gap-1.5 text-[11px] font-medium"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  Handover Date
                </div>
                <div
                  className="font-bold font-mono-tabular mt-1"
                  style={{ color: 'var(--ink)' }}
                >
                  {formatShortDate(trip.completed_at)}
                </div>
              </div>
            </div>

            {trip.notes && (
              <div
                className="p-3 rounded-xl border text-xs"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                }}
              >
                <div
                  className="flex items-center gap-1.5 font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  <FileText className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  Handover Note
                </div>
                <p style={{ color: 'var(--ink-muted)' }}>{trip.notes}</p>
              </div>
            )}

            <div className="flex justify-end">
              <TripActionButton onClick={onDone}>Done</TripActionButton>
            </div>
          </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
