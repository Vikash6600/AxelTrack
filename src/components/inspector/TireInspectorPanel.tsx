import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  Disc,
  Gauge,
  History,
  Pencil,
  RotateCcw,
  Split,
} from 'lucide-react';
import type {
  HealthStatus,
  TireHistoryRecord,
  TirePosition,
  Vehicle,
} from '../../types/fleet';
import { formatTirePositionName } from '../../utils/axleLayouts';
import {
  formatIndianNumber,
  formatKm,
  formatShortDate,
} from '../../utils/format';
import {
  computePairTelemetry,
  computeTireTelemetry,
  getHealthLabel,
} from '../../utils/telemetry';

interface TireInspectorPanelProps {
  vehicle: Vehicle;
  allVehicleTires: TirePosition[];
  selectedTires: TirePosition[];
  tireHistory: TireHistoryRecord[];
  pairMode: boolean;
  onSwitchToSingleMode: () => void;
  onSelectTireFromOverview: (tire: TirePosition) => void;
  onOpenReplaceModal: () => void;
  onUpdateTargetKm: (positionIds: string[], targetKm: number) => void;
}

const STATUS_BADGE_VARS: Record<
  HealthStatus,
  { bg: string; text: string }
> = {
  healthy: { bg: 'var(--present-soft)', text: 'var(--present)' },
  warning: { bg: 'var(--half-soft)', text: 'var(--half)' },
  critical: { bg: 'var(--absent-soft)', text: 'var(--absent)' },
};

const GAUGE_STROKE: Record<HealthStatus, string> = {
  healthy: '#4CB07D',
  warning: '#E0A445',
  critical: '#E2766B',
};

const AnimatedKmCounter: React.FC<{ value: number }> = ({ value }) => {
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0.65, y: 3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
    >
      {formatIndianNumber(value)}
    </motion.span>
  );
};

const RadialWearGauge: React.FC<{
  percent: number;
  health: HealthStatus;
}> = React.memo(({ percent, health }) => {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percent));
  const targetOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth="8"
        />
        <motion.circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={GAUGE_STROKE[health]}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="text-base font-bold font-mono-tabular"
          style={{ color: 'var(--ink)' }}
        >
          {Math.round(percent)}%
        </span>
        <span
          className="text-[9px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--ink-muted)' }}
        >
          Used
        </span>
      </div>
    </div>
  );
});

const TireInspectorPanelComponent: React.FC<TireInspectorPanelProps> = ({
  vehicle,
  allVehicleTires,
  selectedTires,
  tireHistory,
  pairMode,
  onSwitchToSingleMode,
  onSelectTireFromOverview,
  onOpenReplaceModal,
  onUpdateTargetKm,
}) => {
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState('');

  const primary = selectedTires[0];
  const pairSummary = useMemo(
    () => computePairTelemetry(selectedTires, vehicle.current_odometer),
    [selectedTires, vehicle.current_odometer]
  );

  const overviewStats = useMemo(() => {
    const tireStats = allVehicleTires.map((t) => ({
      tire: t,
      telemetry: computeTireTelemetry(t, vehicle.current_odometer),
    }));
    const criticalList = tireStats.filter(
      (s) => s.telemetry.health === 'critical'
    );
    const warningList = tireStats.filter(
      (s) => s.telemetry.health === 'warning'
    );
    const healthyCount = tireStats.filter(
      (s) => s.telemetry.health === 'healthy'
    ).length;

    return {
      criticalList,
      warningList,
      healthyCount,
      attentionList: [...criticalList, ...warningList].slice(0, 6),
    };
  }, [allVehicleTires, vehicle.current_odometer]);

  useEffect(() => {
    setEditingTarget(false);
    if (pairSummary) {
      setTargetInput(String(pairSummary.targetKm));
    }
  }, [primary?.id, selectedTires.length, pairSummary?.targetKm]);

  if (!primary || !pairSummary) {
    const { criticalList, warningList, healthyCount, attentionList } =
      overviewStats;

    return (
      <div className="space-y-4">
        <div
          className="p-4 rounded-2xl border"
          style={{
            backgroundColor: 'var(--surface-muted)',
            borderColor: 'var(--line)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3
                className="text-sm font-bold"
                style={{ color: 'var(--ink)' }}
              >
                Tap Any Tire on the Chassis
              </h3>
              <p
                className="text-xs mt-0.5"
                style={{ color: 'var(--ink-muted)' }}
              >
                Inspect live tread wear, radial lifespan, and past replacement
                history—or press <span className="font-semibold">Auto Scan</span>{' '}
                to tour all axles.
              </p>
            </div>
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--line)',
                color: 'var(--accent)',
              }}
            >
              <Disc className="w-4.5 h-4.5" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 mt-4">
            <div
              className="p-2.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--line)',
              }}
            >
              <div
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ink-muted)' }}
              >
                Good
              </div>
              <div
                className="text-lg font-bold font-mono-tabular mt-0.5"
                style={{ color: 'var(--present)' }}
              >
                {healthyCount}
              </div>
            </div>
            <div
              className="p-2.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--line)',
              }}
            >
              <div
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--half)' }}
              >
                Due Soon
              </div>
              <div
                className="text-lg font-bold font-mono-tabular mt-0.5"
                style={{ color: 'var(--half)' }}
              >
                {warningList.length}
              </div>
            </div>
            <div
              className="p-2.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--line)',
              }}
            >
              <div
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--absent)' }}
              >
                Change Now
              </div>
              <div
                className="text-lg font-bold font-mono-tabular mt-0.5"
                style={{ color: 'var(--absent)' }}
              >
                {criticalList.length}
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <h4
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              Priority Tire Watchlist
            </h4>
            <span
              className="text-[11px] font-mono-tabular"
              style={{ color: 'var(--ink-muted)' }}
            >
              {allVehicleTires.length} active tires
            </span>
          </div>

          {attentionList.length === 0 ? (
            <div
              className="p-4 rounded-xl border text-xs font-medium"
              style={{
                backgroundColor: 'var(--present-soft)',
                borderColor: 'var(--line)',
                color: 'var(--present)',
              }}
            >
              All {allVehicleTires.length} tires on {vehicle.reg_number} are in
              good condition (&lt;70% wear).
            </div>
          ) : (
            <div className="space-y-2">
              {attentionList.map(({ tire, telemetry }) => (
                <button
                  key={tire.id}
                  type="button"
                  onClick={() => onSelectTireFromOverview(tire)}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border transition-all text-left cursor-pointer group"
                  style={{
                    backgroundColor: 'var(--surface-muted)',
                    borderColor: 'var(--line)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            telemetry.health === 'critical'
                              ? 'var(--absent)'
                              : 'var(--half)',
                        }}
                      />
                      <span
                        className="text-xs font-bold truncate"
                        style={{ color: 'var(--ink)' }}
                      >
                        {formatTirePositionName(
                          vehicle.wheel_config,
                          tire,
                          false
                        )}
                      </span>
                    </div>
                    <div
                      className="text-[11px] mt-0.5 pl-4"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {tire.tire_type} · {tire.brand}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <div
                        className="text-xs font-bold font-mono-tabular"
                        style={{ color: 'var(--ink)' }}
                      >
                        {formatKm(telemetry.kmRun)}
                      </div>
                      <div
                        className="text-[10px] font-mono-tabular font-semibold"
                        style={{
                          color:
                            telemetry.health === 'critical'
                              ? 'var(--absent)'
                              : 'var(--half)',
                        }}
                      >
                        {Math.round(telemetry.percentUsed)}% used
                      </div>
                    </div>
                    <ArrowRight
                      className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-all"
                      style={{ color: 'var(--ink-faint)' }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const selectionKey = selectedTires.map((t) => t.id).join(',');
  const positionTitle = formatTirePositionName(
    vehicle.wheel_config,
    primary,
    pairMode && selectedTires.length > 1
  );

  const selectedPairIds = new Set(selectedTires.map((t) => t.pair_id));
  const selectedPositionIds = new Set(selectedTires.map((t) => t.id));
  const relevantHistory = tireHistory.filter((h) =>
    pairMode && selectedTires.length > 1
      ? selectedPairIds.has(h.pair_id)
      : selectedPositionIds.has(h.position_id)
  );

  const handleSaveTarget = () => {
    const parsed = Number(targetInput);
    if (Number.isFinite(parsed) && parsed >= 1000) {
      onUpdateTargetKm(
        selectedTires.map((t) => t.id),
        parsed
      );
      setEditingTarget(false);
    }
  };

  const badgeStyle = STATUS_BADGE_VARS[pairSummary.health];

  return (
    <motion.div
      key={selectionKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4"
    >
      <div
        className="p-4 rounded-2xl border"
        style={{
          backgroundColor: 'var(--surface-muted)',
          borderColor: 'var(--line)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span
                className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                }}
              >
                {pairSummary.primary.tire_type}
              </span>
              <span
                className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                style={{
                  backgroundColor: badgeStyle.bg,
                  color: badgeStyle.text,
                }}
              >
                {getHealthLabel(pairSummary.health)}
              </span>
              {selectedTires.length > 1 && (
                <span
                  className="px-2 py-0.5 rounded-md text-[10px] font-semibold border"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink-muted)',
                  }}
                >
                  2-Tire Pair
                </span>
              )}
            </div>
            <h3 className="text-base font-bold" style={{ color: 'var(--ink)' }}>
              {positionTitle}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              {pairSummary.primary.brand}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenReplaceModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--on-accent)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Log Replacement
          </button>
        </div>

        <div
          className="flex items-center gap-4 pt-2 border-t"
          style={{ borderColor: 'var(--line)' }}
        >
          <RadialWearGauge
            percent={pairSummary.percentUsed}
            health={pairSummary.health}
          />

          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <div
                className="text-[11px] font-medium"
                style={{ color: 'var(--ink-muted)' }}
              >
                Distance Covered
              </div>
              <div
                className="text-2xl font-bold font-mono-tabular leading-tight"
                style={{ color: 'var(--ink)' }}
              >
                <AnimatedKmCounter value={pairSummary.kmRun} />{' '}
                <span
                  className="text-sm font-medium"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  km
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <div>
                <span style={{ color: 'var(--ink-muted)' }}>Remaining: </span>
                <span
                  className="font-mono-tabular font-semibold"
                  style={{ color: 'var(--ink)' }}
                >
                  {formatKm(pairSummary.remainingKm)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span style={{ color: 'var(--ink-muted)' }}>Target: </span>
                {editingTarget ? (
                  <span className="inline-flex items-center gap-1">
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={targetInput}
                      onChange={(e) => setTargetInput(e.target.value)}
                      className="w-20 px-1.5 py-0.5 text-xs font-mono-tabular border rounded-md focus:outline-none"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--accent)',
                        color: 'var(--ink)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleSaveTarget}
                      className="p-0.5 rounded cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--on-accent)',
                      }}
                      title="Save target lifespan"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingTarget(true)}
                    className="inline-flex items-center gap-1 font-mono-tabular font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                    title="Edit target lifespan"
                  >
                    {formatKm(pairSummary.targetKm)}
                    <Pencil className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {pairSummary.hasSplitWear && pairMode && (
        <div
          className="flex items-center justify-between gap-3 p-3 rounded-xl border text-xs"
          style={{
            backgroundColor: 'var(--half-soft)',
            borderColor: 'var(--line)',
            color: 'var(--half)',
          }}
        >
          <div className="flex items-start gap-2">
            <Split className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Inner &amp; Outer tires have different mileage
              </div>
              <div className="text-[11px] font-mono-tabular mt-0.5 opacity-90">
                {pairSummary.tires
                  .map((t) => {
                    const m = computeTireTelemetry(t, vehicle.current_odometer);
                    return `${t.sub_position.toUpperCase()}: ${formatKm(m.kmRun)}`;
                  })
                  .join(' · ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onSwitchToSingleMode}
            className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line)',
              color: 'var(--ink)',
            }}
          >
            Inspect Single
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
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
            Fitted Odometer
          </div>
          <div
            className="text-sm font-bold font-mono-tabular mt-1"
            style={{ color: 'var(--ink)' }}
          >
            {formatKm(pairSummary.primary.fitted_odo)}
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
            Fitted Date
          </div>
          <div
            className="text-sm font-bold font-mono-tabular mt-1"
            style={{ color: 'var(--ink)' }}
          >
            {formatShortDate(pairSummary.primary.fitted_date)}
          </div>
        </div>
      </div>

      {pairSummary.health === 'critical' && (
        <div
          className="flex items-center gap-2.5 p-3 rounded-xl border text-xs"
          style={{
            backgroundColor: 'var(--absent-soft)',
            borderColor: 'var(--line)',
            color: 'var(--absent)',
          }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Exceeded 90% of target lifespan ({formatKm(pairSummary.targetKm)}).
            Schedule replacement before next long-haul dispatch.
          </span>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-2">
          <h4
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--ink-muted)' }}
          >
            <History className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            Position History
          </h4>
          <span
            className="text-[11px] font-mono-tabular"
            style={{ color: 'var(--ink-muted)' }}
          >
            {relevantHistory.length} removed
          </span>
        </div>

        {relevantHistory.length === 0 ? (
          <div
            className="p-3.5 rounded-xl border text-xs"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--line)',
              color: 'var(--ink-muted)',
            }}
          >
            No prior tires archived for this position yet. Logging a replacement
            will record the current tire&apos;s lifespan here.
          </div>
        ) : (
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {relevantHistory.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="px-1.5 py-0.5 rounded border text-[10px] font-bold"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--line)',
                        color: 'var(--ink)',
                      }}
                    >
                      {item.tire_type}
                    </span>
                    {item.sub_position !== 'single' && (
                      <span
                        className="text-[10px] font-mono-tabular uppercase"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {item.sub_position}
                      </span>
                    )}
                    <span
                      className="font-semibold truncate"
                      style={{ color: 'var(--ink)' }}
                    >
                      {item.brand}
                    </span>
                  </div>
                  <div
                    className="text-[11px] font-mono-tabular mt-0.5"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Removed {formatShortDate(item.removed_date)} ·{' '}
                    {formatIndianNumber(item.fitted_odo)} →{' '}
                    {formatIndianNumber(item.removed_odo)} km
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className="text-xs font-bold font-mono-tabular"
                    style={{ color: 'var(--present)' }}
                  >
                    {formatKm(item.total_km_run)}
                  </div>
                  <div
                    className="text-[10px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Total lasted
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export const TireInspectorPanel = React.memo(TireInspectorPanelComponent);
