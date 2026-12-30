import { validDate } from '../../../mobile/src/utils/fleetSync';
import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Droplets, X } from 'lucide-react';
import type { OilService, Vehicle } from '../../types/fleet';
import { formatKm, todayIsoDate } from '../../utils/format';
import {
  computeOilTelemetry,
  getOilHealthLabel,
  OIL_SERVICE_META,
} from '../../utils/telemetry';

interface QuickOilModalProps {
  isOpen: boolean;
  vehicle: Vehicle;
  oilServices: OilService[];
  onClose: () => void;
  onConfirm: (payload: {
    serviceId: string;
    changed_odo: number;
    changed_date: string;
    brand_note?: string;
  }) => void;
}

export const QuickOilModal: React.FC<QuickOilModalProps> = ({
  isOpen,
  vehicle,
  oilServices,
  onClose,
  onConfirm,
}) => {
  const mostDue = [...oilServices].sort(
    (a, b) =>
      computeOilTelemetry(b, vehicle.current_odometer).percentUsed -
      computeOilTelemetry(a, vehicle.current_odometer).percentUsed
  )[0];

  const [selectedServiceId, setSelectedServiceId] = useState(
    mostDue?.id ?? oilServices[0]?.id ?? ''
  );
  const [changedOdo, setChangedOdo] = useState(
    String(vehicle.current_odometer)
  );
  const [error, setError] = useState('');
  const [changedDate, setChangedDate] = useState(todayIsoDate());
  const [brandNote, setBrandNote] = useState('');

  if (!isOpen || oilServices.length === 0) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validDate(changedDate)) return setError('Enter a valid service date (YYYY-MM-DD).');
    const odo = changedOdo.trim() ? Number(changedOdo) : NaN;
    if (!selectedServiceId || !Number.isSafeInteger(odo) || odo < 0) return setError('Enter a valid odometer in whole kilometres.');

    onConfirm({
      serviceId: selectedServiceId,
      changed_odo: odo,
      changed_date: changedDate,
      brand_note: brandNote.trim() || undefined,
    });
    onClose();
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
          className="w-full max-w-md rounded-3xl liquid-glass-elevated overflow-hidden"
        >
          <div
            className="flex items-center justify-between px-5 py-4 border-b"
            style={{ borderColor: 'var(--line)' }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl border flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--line)',
                  color: 'var(--accent)',
                }}
              >
                <Droplets className="w-4 h-4" />
              </div>
              <div>
                <h3
                  className="text-sm font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  Log Oil / Grease Service
                </h3>
                <p
                  className="text-xs font-mono-tabular"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {vehicle.reg_number} · {formatKm(vehicle.current_odometer)}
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

          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div>
              <label
                className="block text-xs font-semibold mb-1.5"
                style={{ color: 'var(--ink)' }}
              >
                Select Service Item
              </label>
              <div className="grid grid-cols-2 gap-2">
                {oilServices.map((svc) => {
                  const meta = OIL_SERVICE_META[svc.service_type];
                  const tel = computeOilTelemetry(svc, vehicle.current_odometer);
                  const active = selectedServiceId === svc.id;
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => setSelectedServiceId(svc.id)}
                      className="p-2.5 rounded-2xl text-left transition-all cursor-pointer"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-soft)'
                          : 'var(--surface)',
                        border: active
                          ? '2px solid var(--accent)'
                          : '1.5px solid var(--line)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="text-xs font-bold"
                          style={{
                            color: active
                              ? 'var(--accent-strong)'
                              : 'var(--ink)',
                          }}
                        >
                          {meta.shortLabel}
                        </div>
                        {active && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: 'var(--accent)' }}
                          />
                        )}
                      </div>
                      <div
                        className="text-[10px] font-mono-tabular mt-0.5"
                        style={{
                          color: active
                            ? 'var(--accent-strong)'
                            : 'var(--ink-muted)',
                        }}
                      >
                        {Math.round(tel.percentUsed)}% ·{' '}
                        {getOilHealthLabel(tel.health)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Odometer (km)
                </label>
                <input
                  type="number"
                  min={0}
                  value={changedOdo}
                  onChange={(e) => setChangedOdo(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular border rounded-xl focus:outline-none"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink)',
                  }}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Service Date
                </label>
                <input
                  type="date"
                  value={changedDate}
                  onChange={(e) => setChangedDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular border rounded-xl focus:outline-none"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink)',
                  }}
                />
              </div>
            </div>

            <div>
              <label
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--ink)' }}
              >
                Oil Grade / Bay Note (optional)
              </label>
              <input
                type="text"
                value={brandNote}
                onChange={(e) => setBrandNote(e.target.value)}
                placeholder="e.g. Castrol Vecton 15W-40 + Filters"
                className="w-full px-3 py-2 text-xs border rounded-xl focus:outline-none"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                  color: 'var(--ink)',
                }}
              />
            </div>

            {error && <p role="alert" style={{color: 'var(--absent)'}}>{error}</p>}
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
                Save Service
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
