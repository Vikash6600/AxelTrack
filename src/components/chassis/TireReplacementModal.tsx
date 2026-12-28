import { validDate } from '../../../mobile/src/utils/fleetSync';
import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, CheckCircle2, Disc, X } from 'lucide-react';
import type { TirePosition, TireType, Vehicle } from '../../types/fleet';
import { formatTirePositionName } from '../../utils/axleLayouts';
import { formatKm, todayIsoDate } from '../../utils/format';
import { DEFAULT_TIRE_TARGET_KM } from '../../utils/telemetry';

interface TireReplacementModalProps {
  isOpen: boolean;
  vehicle: Vehicle;
  selectedTires: TirePosition[];
  pairMode: boolean;
  onClose: () => void;
  onConfirm: (payload: {
    tire_type: TireType;
    brand: string;
    fitted_odo: number;
    fitted_date: string;
    target_km: number;
  }) => void;
}

const BRAND_SUGGESTIONS = [
  'MRF Muscle Lug 295/90R20',
  'Apollo EnduRace RA',
  'Michelin X Multi Z',
  'Bridgestone M772',
  'JK Jetsteel JDH',
  'MRF Cold Retread R1',
];

export const TireReplacementModal: React.FC<TireReplacementModalProps> = ({
  isOpen,
  vehicle,
  selectedTires,
  pairMode,
  onClose,
  onConfirm,
}) => {
  const primary = selectedTires[0];
  const [tireType, setTireType] = useState<TireType>('Original');
  const [brand, setBrand] = useState('MRF Muscle Lug 295/90R20');
  const [fittedOdo, setFittedOdo] = useState<string>(
    String(vehicle.current_odometer)
  );
  const [fittedDate, setFittedDate] = useState<string>(todayIsoDate());
  const [targetKm, setTargetKm] = useState<string>(
    String(DEFAULT_TIRE_TARGET_KM.Original)
  );
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !primary) return null;

  const positionLabel = formatTirePositionName(
    vehicle.wheel_config,
    primary,
    pairMode && selectedTires.length > 1
  );

  const handleTypeChange = (nextType: TireType) => {
    setTireType(nextType);
    setTargetKm(String(DEFAULT_TIRE_TARGET_KM[nextType]));
    if (nextType === 'Retreaded' && brand.includes('Muscle Lug')) {
      setBrand('MRF Cold Retread R1');
    } else if (nextType === 'Original' && brand.includes('Retread')) {
      setBrand('MRF Muscle Lug 295/90R20');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validDate(fittedDate)) return setError('Enter a valid replacement date (YYYY-MM-DD).');
    const odoNum = fittedOdo.trim() ? Number(fittedOdo) : NaN;
    const targetNum = Number(targetKm);

    if (!Number.isSafeInteger(odoNum) || odoNum < 0) {
      setError('Enter a valid non-negative odometer reading.');
      return;
    }
    if (!Number.isFinite(targetNum) || targetNum < 1000) {
      setError('Target lifespan must be at least 1,000 km.');
      return;
    }
    if (!brand.trim()) {
      setError('Please enter a tire brand or tread spec.');
      return;
    }

    onConfirm({
      tire_type: tireType,
      brand: brand.trim(),
      fitted_odo: odoNum,
      fitted_date: fittedDate,
      target_km: targetNum,
    });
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
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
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
                className="w-8 h-8 rounded-lg border flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--line)',
                  color: 'var(--accent)',
                }}
              >
                <Disc className="w-4 h-4" />
              </div>
              <div>
                <h3
                  className="text-sm font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  Log Tire Replacement
                </h3>
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {positionLabel}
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

          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div
              className="p-3 rounded-xl border text-xs"
              style={{
                backgroundColor: 'var(--surface-muted)',
                borderColor: 'var(--line)',
                color: 'var(--ink-muted)',
              }}
            >
              Confirming will archive{' '}
              <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                {selectedTires.length === 2
                  ? 'both tires in this pair'
                  : 'this tire'}
              </span>{' '}
              into Position History and reset the counter to{' '}
              <span
                className="font-mono-tabular font-semibold"
                style={{ color: 'var(--present)' }}
              >
                0 km
              </span>
              .
            </div>

            <div>
              <label
                className="block text-xs font-semibold mb-1.5"
                style={{ color: 'var(--ink)' }}
              >
                New Tire Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['Original', 'Retreaded'] as TireType[]).map((type) => {
                  const active = tireType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleTypeChange(type)}
                      className="px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer"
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
                            color: active ? 'var(--accent-strong)' : 'var(--ink)',
                          }}
                        >
                          {type}
                        </div>
                        {active && (
                          <CheckCircle2
                            className="w-4 h-4 shrink-0"
                            style={{ color: 'var(--accent)' }}
                          />
                        )}
                      </div>
                      <div
                        className="text-[11px] font-mono-tabular mt-0.5"
                        style={{
                          color: active
                            ? 'var(--accent-strong)'
                            : 'var(--ink-muted)',
                        }}
                      >
                        Target {formatKm(DEFAULT_TIRE_TARGET_KM[type])}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                className="block text-xs font-semibold mb-1.5"
                style={{ color: 'var(--ink)' }}
              >
                Tire Brand &amp; Spec
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. MRF Muscle Lug 295/90R20"
                className="w-full px-3 py-2 text-sm border rounded-xl focus:outline-none"
                style={inputStyle}
              />
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {BRAND_SUGGESTIONS.map((item) => {
                  const selected =
                    brand.trim().toLowerCase() === item.toLowerCase();
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setBrand(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-full transition-all cursor-pointer"
                      style={{
                        backgroundColor: selected
                          ? 'var(--accent)'
                          : 'var(--surface)',
                        border: selected
                          ? '1.5px solid var(--accent)'
                          : '1.5px solid var(--line)',
                        color: selected ? 'var(--on-accent)' : 'var(--ink)',
                      }}
                    >
                      {selected && <Check className="w-3 h-3" />}
                      {item.split(' ').slice(0, 2).join(' ')}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--ink)' }}
                >
                  Fitted Odometer (km)
                </label>
                <input
                  type="number"
                  min={0}
                  value={fittedOdo}
                  onChange={(e) => setFittedOdo(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border rounded-xl focus:outline-none"
                  style={inputStyle}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--ink)' }}
                >
                  Target Lifespan (km)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={targetKm}
                  onChange={(e) => setTargetKm(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border rounded-xl focus:outline-none"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label
                className="block text-xs font-semibold mb-1.5"
                style={{ color: 'var(--ink)' }}
              >
                Replacement Date
              </label>
              <input
                type="date"
                value={fittedDate}
                onChange={(e) => setFittedDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-tabular border rounded-xl focus:outline-none"
                style={inputStyle}
              />
            </div>

            {error && (
              <div
                className="p-2.5 rounded-lg border text-xs font-medium"
                style={{
                  backgroundColor: 'var(--absent-soft)',
                  borderColor: 'var(--line)',
                  color: 'var(--absent)',
                }}
              >
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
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
                Confirm Replacement
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
