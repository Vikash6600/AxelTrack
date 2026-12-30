import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  Pencil,
  Wrench,
} from 'lucide-react';
import type { HealthStatus, OilService, Vehicle } from '../../types/fleet';
import { formatKm, formatShortDate, todayIsoDate } from '../../utils/format';
import {
  computeOilTelemetry,
  getOilHealthLabel,
  OIL_SERVICE_META,
} from '../../utils/telemetry';

interface OilTrackerPanelProps {
  vehicle: Vehicle;
  oilServices: OilService[];
  onLogService: (payload: {
    serviceId: string;
    changed_odo: number;
    changed_date: string;
    brand_note?: string;
  }) => void;
  onUpdateInterval: (serviceId: string, intervalKm: number) => void;
}

const HEALTH_STYLE: Record<
  HealthStatus,
  { bar: string; bg: string; text: string }
> = {
  healthy: {
    bar: 'var(--present)',
    bg: 'var(--present-soft)',
    text: 'var(--present)',
  },
  warning: {
    bar: 'var(--half)',
    bg: 'var(--half-soft)',
    text: 'var(--half)',
  },
  critical: {
    bar: 'var(--absent)',
    bg: 'var(--absent-soft)',
    text: 'var(--absent)',
  },
};

const OilTrackerPanelComponent: React.FC<OilTrackerPanelProps> = ({
  vehicle,
  oilServices,
  onLogService,
  onUpdateInterval,
}) => {
  const [activeLogId, setActiveLogId] = useState<string | null>(null);
  const [logOdo, setLogOdo] = useState<string>(String(vehicle.current_odometer));
  const [logDate, setLogDate] = useState<string>(todayIsoDate());
  const [logNote, setLogNote] = useState<string>('');

  const [editingIntervalId, setEditingIntervalId] = useState<string | null>(
    null
  );
  const [intervalInput, setIntervalInput] = useState<string>('');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(
    null
  );

  const openLogForm = (service: OilService) => {
    setActiveLogId(service.id);
    setLogOdo(String(vehicle.current_odometer));
    setLogDate(todayIsoDate());
    setLogNote('');
  };

  const handleConfirmLog = (e: React.FormEvent, serviceId: string) => {
    e.preventDefault();
    const odo = Number(logOdo);
    if (!Number.isFinite(odo) || odo < 0) return;

    onLogService({
      serviceId,
      changed_odo: odo,
      changed_date: logDate || todayIsoDate(),
      brand_note: logNote.trim() || undefined,
    });
    setActiveLogId(null);
  };

  const handleSaveInterval = (serviceId: string) => {
    const val = Number(intervalInput);
    if (Number.isFinite(val) && val >= 1000) {
      onUpdateInterval(serviceId, val);
    }
    setEditingIntervalId(null);
  };

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-bold" style={{ color: 'var(--ink)' }}>
          Oil &amp; Grease Intervals
        </h3>
        <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
          All 4 intervals synced live to {formatKm(vehicle.current_odometer)}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {oilServices.map((service) => {
          const meta = OIL_SERVICE_META[service.service_type];
          const telemetry = computeOilTelemetry(
            service,
            vehicle.current_odometer
          );
          const isLogging = activeLogId === service.id;
          const isEditingInterval = editingIntervalId === service.id;
          const isHistoryOpen = expandedHistoryId === service.id;
          const clampedRatio = Math.min(
            1,
            Math.max(0, telemetry.percentUsed / 100)
          );
          const hs = HEALTH_STYLE[telemetry.health];

          return (
            <div
              key={service.id}
              className="p-3.5 rounded-2xl border space-y-2.5 flex flex-col justify-between"
              style={{
                backgroundColor: 'var(--surface-muted)',
                borderColor: 'var(--line)',
              }}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <div
                      className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--line)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Droplets className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-xs font-bold whitespace-nowrap"
                        style={{ color: 'var(--ink)' }}
                      >
                        {meta.label}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span
                          className="px-1.5 py-0.2 rounded text-[10px] font-bold whitespace-nowrap"
                          style={{ backgroundColor: hs.bg, color: hs.text }}
                        >
                          {getOilHealthLabel(telemetry.health)}
                        </span>
                        <span
                          className="text-[10px] truncate"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {meta.subtitle}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      isLogging ? setActiveLogId(null) : openLogForm(service)
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold shrink-0 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--line)',
                      color: 'var(--accent-strong)',
                    }}
                  >
                    <Wrench className="w-3 h-3" />
                    Log Service
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span
                      className="font-mono-tabular font-bold"
                      style={{ color: 'var(--ink)' }}
                    >
                      {formatKm(telemetry.kmRun)}{' '}
                      <span
                        className="font-normal"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        run
                      </span>
                    </span>
                    <span
                      className="font-mono-tabular font-semibold"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {formatKm(telemetry.remainingKm)} left
                    </span>
                  </div>
                  <div
                    className="w-full h-2 rounded-full border overflow-hidden"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--line)',
                    }}
                  >
                    <motion.div
                      className="h-full w-full rounded-full"
                      style={{
                        backgroundColor: hs.bar,
                        transformOrigin: 'left',
                      }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: clampedRatio }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                    />
                  </div>
                </div>

                <div
                  className="flex items-center justify-between text-[11px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <div className="flex items-center gap-1">
                    <span>Every:</span>
                    {isEditingInterval ? (
                      <span className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min={1000}
                          step={5000}
                          value={intervalInput}
                          onChange={(e) => setIntervalInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveInterval(service.id);
                            } else if (e.key === 'Escape') {
                              setEditingIntervalId(null);
                            }
                          }}
                          aria-label={`Edit ${meta.label} interval km`}
                          className="w-20 px-1.5 py-0.5 text-[11px] font-mono-tabular border rounded focus:outline-none"
                          style={{
                            backgroundColor: 'var(--surface)',
                            borderColor: 'var(--accent)',
                            color: 'var(--ink)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveInterval(service.id)}
                          aria-label={`Save ${meta.label} interval`}
                          className="p-0.5 rounded cursor-pointer"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--on-accent)',
                          }}
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIntervalId(service.id);
                          setIntervalInput(String(service.interval_km));
                        }}
                        className="inline-flex items-center gap-1 font-mono-tabular font-semibold cursor-pointer hover:underline"
                        style={{ color: 'var(--ink)' }}
                      >
                        {formatKm(service.interval_km)}
                        <Pencil className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>

                  <span className="font-mono-tabular font-semibold">
                    {Math.round(telemetry.percentUsed)}%
                  </span>
                </div>

                {isLogging && (
                  <form
                    onSubmit={(e) => handleConfirmLog(e, service.id)}
                    className="p-2.5 rounded-xl border space-y-2"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--accent)',
                    }}
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label
                          className="block text-[10px] font-semibold mb-0.5"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          Odometer (km)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={logOdo}
                          onChange={(e) => setLogOdo(e.target.value)}
                          className="w-full px-2 py-1 text-xs font-mono-tabular border rounded-lg focus:outline-none"
                          style={{
                            backgroundColor: 'var(--surface-muted)',
                            borderColor: 'var(--line)',
                            color: 'var(--ink)',
                          }}
                        />
                      </div>
                      <div>
                        <label
                          className="block text-[10px] font-semibold mb-0.5"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          Date
                        </label>
                        <input
                          type="date"
                          value={logDate}
                          onChange={(e) => setLogDate(e.target.value)}
                          className="w-full px-2 py-1 text-xs font-mono-tabular border rounded-lg focus:outline-none"
                          style={{
                            backgroundColor: 'var(--surface-muted)',
                            borderColor: 'var(--line)',
                            color: 'var(--ink)',
                          }}
                        />
                      </div>
                    </div>
                    <input
                      type="text"
                      value={logNote}
                      onChange={(e) => setLogNote(e.target.value)}
                      placeholder="Oil grade / bay note (optional)"
                      className="w-full px-2 py-1 text-xs border rounded-lg focus:outline-none"
                      style={{
                        backgroundColor: 'var(--surface-muted)',
                        borderColor: 'var(--line)',
                        color: 'var(--ink)',
                      }}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveLogId(null)}
                        className="px-2 py-1 text-[11px] font-semibold cursor-pointer"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--accent)',
                          color: 'var(--on-accent)',
                        }}
                      >
                        Save Service
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <div
                className="pt-1.5 border-t space-y-1.5"
                style={{ borderColor: 'var(--line)' }}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className="truncate"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Last: {formatShortDate(service.last_changed_date)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedHistoryId(isHistoryOpen ? null : service.id)
                    }
                    className="inline-flex items-center gap-0.5 font-semibold hover:underline shrink-0 cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    History ({service.history.length})
                    {isHistoryOpen ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>
                </div>

                {isHistoryOpen && (
                  <div className="space-y-1">
                    {service.history.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-[10px]"
                        style={{ backgroundColor: 'var(--surface)' }}
                      >
                        <span
                          className="font-mono-tabular font-semibold truncate"
                          style={{ color: 'var(--ink)' }}
                        >
                          {formatKm(rec.changed_odo)}
                          {rec.brand_note ? ` · ${rec.brand_note}` : ''}
                        </span>
                        <span
                          className="font-mono-tabular shrink-0"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {formatShortDate(rec.changed_date)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const OilTrackerPanel = React.memo(OilTrackerPanelComponent);
