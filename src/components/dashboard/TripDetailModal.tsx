import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  FileText,
  Fuel,
  Gauge,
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

interface TripDetailModalProps {
  trip: Trip | null;
  vehicle?: Vehicle;
  driver?: Driver;
  routes: RouteMaster[];
  onClose: () => void;
}

export const TripDetailModal: React.FC<TripDetailModalProps> = ({
  trip,
  vehicle,
  driver,
  routes,
  onClose,
}) => {
  if (!trip) return null;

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
        onClick={onClose}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Trip Handover Details"
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg rounded-3xl liquid-glass-elevated overflow-hidden"
        >
          <div
            className="flex items-center justify-between px-5 py-4 border-b"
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
                  className="text-sm font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  Trip Handover Details
                </h3>
                <p
                  className="text-xs truncate"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {trip.route}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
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
                  Distance Run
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
                  Diesel Filled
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
                  Actual Mileage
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
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                }}
              >
                Close Details
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
