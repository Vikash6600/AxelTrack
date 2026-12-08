import React from 'react';
import {
  AlertCircle,
  Moon,
  RotateCcw,
  Settings2,
  Sun,
  Truck,
} from 'lucide-react';
import { useAppTheme } from '../../store/useTheme';
import type { Vehicle } from '../../types/fleet';
import { getWheelConfigMeta } from '../../utils/axleLayouts';
import { formatKm } from '../../utils/format';

interface TopTelemetryBarProps {
  vehicles: Vehicle[];
  selectedVehicle: Vehicle;
  tireAlertCount: number;
  oilAlertCount: number;
  onSelectVehicle: (vehicleId: string) => void;
  onOpenEditVehicle: () => void;
  onResetDemo: () => void;
}

export const TopTelemetryBar: React.FC<TopTelemetryBarProps> = ({
  vehicles,
  selectedVehicle,
  tireAlertCount,
  oilAlertCount,
  onSelectVehicle,
  onOpenEditVehicle,
  onResetDemo,
}) => {
  const { scheme, toggleScheme } = useAppTheme();
  const wheelMeta = getWheelConfigMeta(selectedVehicle.wheel_config);

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-xl"
      style={{
        backgroundColor: 'var(--tab-bar)',
        borderColor: 'var(--line)',
      }}
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2.5">
        {/* Brand + Active Truck Switcher */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm"
              style={{
                background: 'linear-gradient(135deg, var(--hero-start), var(--hero-end))',
                color: '#F2FAF7',
                border: '1px solid var(--glass-edge)',
              }}
            >
              <Truck className="w-4.5 h-4.5" />
            </div>
            <div className="hidden sm:block">
              <div
                className="text-xs font-extrabold tracking-tight leading-none"
                style={{ color: 'var(--ink)' }}
              >
                AXLEPULSE
              </div>
              <div
                className="text-[10px] font-medium mt-0.5"
                style={{ color: 'var(--ink-muted)' }}
              >
                Fleet Telemetry
              </div>
            </div>
          </div>

          <div
            className="h-5 w-px hidden sm:block"
            style={{ backgroundColor: 'var(--line)' }}
          />

          {/* Compact Vehicle Switcher */}
          <div className="flex items-center gap-1.5 min-w-0">
            <select
              aria-label="Select Lorry"
              value={selectedVehicle.id}
              onChange={(e) => onSelectVehicle(e.target.value)}
              className="px-2.5 sm:px-3 py-1.5 text-xs font-bold font-mono-tabular rounded-full border focus:outline-none cursor-pointer truncate max-w-[170px] sm:max-w-none"
              style={{
                backgroundColor: 'var(--surface-muted)',
                borderColor: 'var(--line)',
                color: 'var(--ink)',
              }}
            >
              {vehicles.map((v) => {
                const meta = getWheelConfigMeta(v.wheel_config);
                return (
                  <option key={v.id} value={v.id}>
                    {v.reg_number} · {meta.badge}
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              onClick={onOpenEditVehicle}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-[11px] font-bold font-mono-tabular transition-colors cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--line)',
                color: 'var(--accent-strong)',
              }}
              title="Configure wheel layout & lorry details"
            >
              <span>{wheelMeta.badge}</span>
              <Settings2 className="w-3 h-3" />
            </button>
          </div>

          <div
            className="hidden md:block text-xs font-mono-tabular"
            style={{ color: 'var(--ink-muted)' }}
          >
            Odo:{' '}
            <strong style={{ color: 'var(--ink)' }}>
              {formatKm(selectedVehicle.current_odometer)}
            </strong>
          </div>
        </div>

        {/* Right Controls: Alerts, Theme Toggle, Reset */}
        <div className="flex items-center gap-2 ml-auto shrink-0">
          {(tireAlertCount > 0 || oilAlertCount > 0) && (
            <div
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--half-soft)',
                borderColor: 'var(--line)',
                color: 'var(--half)',
              }}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>
                {tireAlertCount > 0 && `${tireAlertCount} Tires`}
                {tireAlertCount > 0 && oilAlertCount > 0 && ' · '}
                {oilAlertCount > 0 && `${oilAlertCount} Oil`}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleScheme}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--line)',
              color: 'var(--ink)',
            }}
            title={`Switch to ${scheme === 'dark' ? 'Light' : 'Dark'} mode`}
          >
            {scheme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" style={{ color: 'var(--half)' }} />
            ) : (
              <Moon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            )}
            <span className="hidden sm:inline">
              {scheme === 'dark' ? 'Dark' : 'Light'}
            </span>
          </button>

          <button
            type="button"
            onClick={onResetDemo}
            className="p-2 rounded-full border transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--line)',
              color: 'var(--ink-muted)',
            }}
            title="Reset demo fleet data"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
