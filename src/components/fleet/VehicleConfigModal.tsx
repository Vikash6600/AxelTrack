import { registrationError } from '../../../mobile/src/utils/vehicleRegistration';
import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Truck, X } from 'lucide-react';
import type { Vehicle, WheelConfig } from '../../types/fleet';
import { WHEEL_CONFIG_OPTIONS } from '../../utils/axleLayouts';

interface VehicleConfigModalProps {
  vehicles: Vehicle[];
  isOpen: boolean;
  mode: 'add' | 'edit';
  initialVehicle?: Vehicle;
  onClose: () => void;
  onSave: (payload: {
    reg_number: string;
    wheel_config: WheelConfig;
    current_odometer: number;
    active_route: string;
    status: Vehicle['status'];
    model_name?: string;
  }) => void;
}

export const VehicleConfigModal: React.FC<VehicleConfigModalProps> = ({
  vehicles,
  isOpen,
  mode,
  initialVehicle,
  onClose,
  onSave,
}) => {
  const [regNumber, setRegNumber] = useState(
    mode === 'edit' && initialVehicle ? initialVehicle.reg_number : ''
  );
  const [modelName, setModelName] = useState(
    mode === 'edit' && initialVehicle ? initialVehicle.model_name ?? '' : ''
  );
  const [wheelConfig, setWheelConfig] = useState<WheelConfig>(
    mode === 'edit' && initialVehicle ? initialVehicle.wheel_config : '12'
  );
  const [odometer, setOdometer] = useState(
    mode === 'edit' && initialVehicle
      ? String(initialVehicle.current_odometer)
      : '125000'
  );
  const [activeRoute, setActiveRoute] = useState(
    mode === 'edit' && initialVehicle
      ? initialVehicle.active_route
      : 'Namakkal → Delhi → Namakkal'
  );
  const [status, setStatus] = useState<Vehicle['status']>(
    mode === 'edit' && initialVehicle ? initialVehicle.status : 'Service Bay'
  );
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const issue = registrationError(regNumber, vehicles, initialVehicle?.id);
    if (issue) {
      setError(issue);
      return;
    }
    const odoNum = odometer.trim() ? Number(odometer) : NaN;
    if (mode === 'edit' && initialVehicle && odoNum < initialVehicle.current_odometer) {
      setError('The odometer cannot be lower than the current reading.');
      return;
    }
    if (!Number.isSafeInteger(odoNum) || odoNum < 0) {
      setError('Enter a valid non-negative odometer reading.');
      return;
    }

    onSave({
      reg_number: regNumber.trim().toUpperCase(),
      wheel_config: wheelConfig,
      current_odometer: odoNum,
      active_route: activeRoute.trim() || 'Namakkal Yard',
      status,
      model_name: modelName.trim() || undefined,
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
          className="w-full max-w-lg rounded-3xl liquid-glass-elevated overflow-hidden max-h-[90vh] flex flex-col"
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
                <Truck className="w-4 h-4" />
              </div>
              <div>
                <h3
                  className="text-sm font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  {mode === 'add'
                    ? 'Add New Lorry to Fleet'
                    : 'Configure Lorry & Axles'}
                </h3>
                <p
                  className="text-xs"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Choose wheel layout to dynamically morph chassis &amp; tire slots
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

          <form
            onSubmit={handleSubmit}
            className="p-5 space-y-4 overflow-y-auto"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Registration Number
                </label>
                <input
                  type="text"
                  value={regNumber}
                  onChange={(e) => setRegNumber(e.target.value)}
                  placeholder="TN 28 CX 8840"
                  className="w-full px-3 py-2 text-sm font-mono-tabular uppercase border rounded-xl focus:outline-none"
                  style={inputStyle}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Truck Make / Model
                </label>
                <input
                  type="text"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="e.g. Ashok Leyland 4220"
                  className="w-full px-3 py-2 text-sm border rounded-xl focus:outline-none"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label
                className="block text-xs font-semibold mb-1.5"
                style={{ color: 'var(--ink)' }}
              >
                Axle &amp; Wheel Configuration
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {WHEEL_CONFIG_OPTIONS.map((opt) => {
                  const active = wheelConfig === opt.config;
                  return (
                    <button
                      key={opt.config}
                      type="button"
                      onClick={() => setWheelConfig(opt.config)}
                      className="p-2.5 rounded-xl text-left transition-all cursor-pointer"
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
                        <span
                          className="text-xs font-bold"
                          style={{
                            color: active
                              ? 'var(--accent-strong)'
                              : 'var(--ink)',
                          }}
                        >
                          {opt.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="px-1.5 py-0.5 rounded border text-[10px] font-mono-tabular font-bold"
                            style={{
                              backgroundColor: active
                                ? 'var(--accent)'
                                : 'var(--surface-muted)',
                              borderColor: active
                                ? 'var(--accent)'
                                : 'var(--line)',
                              color: active
                                ? 'var(--on-accent)'
                                : 'var(--ink-muted)',
                            }}
                          >
                            {opt.badge}
                          </span>
                          {active && (
                            <CheckCircle2
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: 'var(--accent)' }}
                            />
                          )}
                        </div>
                      </div>
                      <div
                        className="text-[11px] mt-0.5"
                        style={{
                          color: active
                            ? 'var(--accent-strong)'
                            : 'var(--ink-muted)',
                        }}
                      >
                        {opt.summary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Master Odometer (km)
                </label>
                <input
                  type="number"
                  min={0}
                  value={odometer}
                  onChange={(e) => setOdometer(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border rounded-xl focus:outline-none"
                  style={inputStyle}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: 'var(--ink)' }}
                >
                  Current Status
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as Vehicle['status'])
                  }
                  className="w-full px-3 py-2 text-sm border rounded-xl focus:outline-none"
                  style={inputStyle}
                >
                  <option value="Service Bay">Service Bay</option>
                  <option value="On Trip">On Trip</option>
                  <option value="Idle / Handover">Idle / Handover</option>
                </select>
              </div>
            </div>

            <div>
              <label
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--ink)' }}
              >
                Active Route / Corridor
              </label>
              <input
                type="text"
                value={activeRoute}
                onChange={(e) => setActiveRoute(e.target.value)}
                placeholder="Namakkal → Kolkata → Namakkal"
                className="w-full px-3 py-2 text-sm border rounded-xl focus:outline-none"
                style={inputStyle}
              />
            </div>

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
                {mode === 'add' ? 'Create Lorry' : 'Apply Configuration'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
