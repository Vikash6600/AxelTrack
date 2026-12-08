import React from 'react';
import { motion } from 'framer-motion';
import {
  Disc,
  Droplets,
  Fuel,
  Gauge,
  MapPin,
} from 'lucide-react';
import { getWheelConfigMeta } from '../../utils/axleLayouts';
import { formatIndianNumber, formatKm, formatMileage } from '../../utils/format';
import type { VehicleFleetSummary } from '../../utils/telemetry';

interface FleetOverviewStripProps {
  summaries: VehicleFleetSummary[];
  selectedVehicleId: string;
  fleetAvgMileage: number;
  fleetTotalDieselLiters: number;
  onSelectVehicle: (vehicleId: string) => void;
  onJumpToWatchlist: () => void;
  onJumpToOil: () => void;
  onJumpToDieselMaster: () => void;
}

const FleetOverviewStripComponent: React.FC<FleetOverviewStripProps> = ({
  summaries,
  selectedVehicleId,
  fleetAvgMileage,
  fleetTotalDieselLiters,
  onSelectVehicle,
  onJumpToWatchlist,
  onJumpToOil,
  onJumpToDieselMaster,
}) => {
  const active =
    summaries.find((s) => s.vehicle.id === selectedVehicleId) ?? summaries[0];

  if (!active) return null;

  return (
    <section className="space-y-3">
      {/* Clickable Fleet Lorry Cards */}
      <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
        {summaries.map((item) => {
          const isSelected = item.vehicle.id === selectedVehicleId;
          const wheelMeta = getWheelConfigMeta(item.vehicle.wheel_config);

          return (
            <button
              key={item.vehicle.id}
              type="button"
              onClick={() => onSelectVehicle(item.vehicle.id)}
              className={`relative min-w-[215px] sm:min-w-[235px] flex-1 p-3 rounded-2xl text-left transition-all cursor-pointer ${
                isSelected
                  ? 'liquid-glass-elevated border-[#059669]'
                  : 'liquid-glass hover:border-[#059669]/40'
              }`}
            >
              {isSelected && (
                <motion.div
                  layoutId="activeFleetTruckRing"
                  className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-[#10B981]/35"
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                />
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold font-mono-tabular text-[#0A1F16]">
                  {item.vehicle.reg_number}
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-[#F5F8F6] border border-[#E2ECE7] text-[10px] font-mono-tabular font-bold text-[#059669]">
                  {wheelMeta.badge}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 mt-1.5">
                <span className="text-xs font-semibold font-mono-tabular text-[#0A1F16]">
                  {formatKm(item.vehicle.current_odometer)}
                </span>

                {item.totalAlerts > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                    {item.totalAlerts} Attention
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[10px] font-bold text-[#059669]">
                    All Good
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 mt-1.5 text-[11px] text-[#4A6659]">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    item.vehicle.status === 'On Trip'
                      ? 'bg-[#10B981]'
                      : item.vehicle.status === 'Service Bay'
                      ? 'bg-amber-500'
                      : 'bg-slate-400'
                  }`}
                />
                <span className="truncate">{item.vehicle.active_route}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 4 Owner-Friendly Executive Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {/* Card 1: Odometer & Active Route */}
        <div className="p-3.5 rounded-2xl liquid-glass">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#4A6659]">
              Master Odometer
            </span>
            <Gauge className="w-4 h-4 text-[#059669]" />
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono-tabular text-[#0A1F16] mt-1">
            {formatKm(active.vehicle.current_odometer)}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-[#4A6659] mt-1 truncate">
            <MapPin className="w-3 h-3 text-[#059669] shrink-0" />
            <span className="truncate">{active.vehicle.active_route}</span>
          </div>
        </div>

        {/* Card 2: Diesel & Mileage Summary */}
        <button
          type="button"
          onClick={onJumpToDieselMaster}
          className="p-3.5 rounded-2xl liquid-glass hover:border-[#059669] transition-all text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#4A6659]">
              Diesel &amp; Mileage
            </span>
            <Fuel className="w-4 h-4 text-[#059669]" />
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono-tabular text-[#059669] mt-1">
            {active.avgMileage > 0
              ? formatMileage(active.avgMileage)
              : formatMileage(fleetAvgMileage)}
          </div>
          <div className="text-[11px] font-mono-tabular text-[#4A6659] mt-1 truncate">
            {active.tripCount} trips · {formatIndianNumber(active.totalDieselLiters)} L
            <span className="hidden sm:inline">
              {' '}
              (Fleet {formatIndianNumber(fleetTotalDieselLiters)} L)
            </span>
          </div>
        </button>

        {/* Card 3: Tire Lifecycle Health */}
        <button
          type="button"
          onClick={onJumpToWatchlist}
          className="p-3.5 rounded-2xl liquid-glass hover:border-[#059669] transition-all text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#4A6659]">
              Tire Condition
            </span>
            <Disc className="w-4 h-4 text-[#059669]" />
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-lg sm:text-xl font-extrabold font-mono-tabular text-[#0A1F16]">
              {active.healthyTires}
              <span className="text-xs font-semibold text-[#059669] ml-1">Good</span>
            </span>
            {active.criticalTires > 0 && (
              <span className="text-xs font-bold font-mono-tabular text-red-600">
                {active.criticalTires} Change
              </span>
            )}
          </div>
          <div className="text-[11px] font-mono-tabular text-[#4A6659] mt-1 truncate">
            {active.warningTires} Soon · {active.criticalTires} Change
          </div>
        </button>

        {/* Card 4: Oil & Grease Readiness */}
        <button
          type="button"
          onClick={onJumpToOil}
          className="p-3.5 rounded-2xl liquid-glass hover:border-[#059669] transition-all text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#4A6659]">
              Oil &amp; Grease
            </span>
            <Droplets className="w-4 h-4 text-[#059669]" />
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono-tabular text-[#0A1F16] mt-1">
            {active.oilAlerts === 0 ? (
              <span className="text-[#059669]">All Good</span>
            ) : (
              <span
                className={
                  active.oilCriticalCount > 0 ? 'text-red-600' : 'text-amber-600'
                }
              >
                {active.oilAlerts} {active.oilAlerts === 1 ? 'Item Due' : 'Items Due'}
              </span>
            )}
          </div>
          <div className="text-[11px] font-mono-tabular text-[#4A6659] mt-1 truncate">
            {active.nextOilDue
              ? `${active.nextOilDue.shortLabel}: ${formatKm(
                  active.nextOilDue.remainingKm
                )} left`
              : 'Synced to odometer'}
          </div>
        </button>
      </div>
    </section>
  );
};

export const FleetOverviewStrip = React.memo(FleetOverviewStripComponent);
