import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Database,
  Fuel,
  LayoutDashboard,
  Route,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type {
  Driver,
  OilService,
  RouteMaster,
  TireHistoryRecord,
  TirePosition,
  Trip,
  Vehicle,
} from '../../types/fleet';
import { formatKm, formatMileage, formatShortDate } from '../../utils/format';
import type { VehicleFleetSummary } from '../../utils/telemetry';
import { DieselTripMasterPanel } from '../dashboard/DieselTripMasterPanel';
import { MastersPanel } from '../masters/MastersPanel';
import { OilTrackerPanel } from './OilTrackerPanel';
import { TireInspectorPanel } from './TireInspectorPanel';

export type WorkspaceView = 'overview' | 'diesel_trips' | 'masters';

interface RightWorkspaceProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  vehicle: Vehicle;
  vehicles: Vehicle[];
  summaries: VehicleFleetSummary[];
  vehicleTires: TirePosition[];
  selectedTires: TirePosition[];
  tireHistory: TireHistoryRecord[];
  oilServices: OilService[];
  drivers: Driver[];
  routes: RouteMaster[];
  trips: Trip[];
  pairMode: boolean;
  tireAlertCount: number;
  oilAlertCount: number;
  onSwitchToSingleMode: () => void;
  onSelectTireFromOverview: (tire: TirePosition) => void;
  onOpenReplaceModal: () => void;
  onUpdateTireTarget: (positionIds: string[], targetKm: number) => void;
  onLogOilService: (payload: {
    serviceId: string;
    changed_odo: number;
    changed_date: string;
    brand_note?: string;
  }) => void;
  onUpdateOilInterval: (serviceId: string, intervalKm: number) => void;
  onOpenQuickTrip: () => void;
  onSelectTrip: (trip: Trip) => void;
  onAddRoute: (input: {
    name: string;
    approx_distance_km: number;
    target_mileage_kml: number;
  }) => void;
  onUpdateRoute: (
    routeId: string,
    input: {
      name: string;
      approx_distance_km: number;
      target_mileage_kml: number;
    }
  ) => void;
  onDeleteRoute: (routeId: string) => void;
  onAddDriver: (input: { name: string; phone: string }) => void;
  onUpdateDriver: (
    driverId: string,
    input: { name: string; phone: string }
  ) => void;
  onSelectVehicle: (vehicleId: string) => void;
  onOpenAddVehicle: () => void;
}

export const RightWorkspace: React.FC<RightWorkspaceProps> = ({
  activeView,
  onChangeView,
  vehicle,
  vehicles,
  summaries,
  vehicleTires,
  selectedTires,
  tireHistory,
  oilServices,
  drivers,
  routes,
  trips,
  pairMode,
  tireAlertCount,
  oilAlertCount,
  onSwitchToSingleMode,
  onSelectTireFromOverview,
  onOpenReplaceModal,
  onUpdateTireTarget,
  onLogOilService,
  onUpdateOilInterval,
  onOpenQuickTrip,
  onSelectTrip,
  onAddRoute,
  onUpdateRoute,
  onDeleteRoute,
  onAddDriver,
  onUpdateDriver,
  onSelectVehicle,
  onOpenAddVehicle,
}) => {
  const driverMap = useMemo(
    () => new Map(drivers.map((d) => [d.id, d])),
    [drivers]
  );

  const recentVehicleTrips = useMemo(
    () => trips.filter((t) => t.vehicle_id === vehicle.id).slice(0, 3),
    [trips, vehicle.id]
  );

  const views: Array<{
    id: WorkspaceView;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'overview',
      label: 'Chassis & Health',
      shortLabel: 'Health',
      icon: <LayoutDashboard className="w-3.5 h-3.5" />,
      badge:
        tireAlertCount + oilAlertCount > 0
          ? tireAlertCount + oilAlertCount
          : undefined,
    },
    {
      id: 'diesel_trips',
      label: 'Diesel & Trips',
      shortLabel: 'Diesel / Trips',
      icon: <Fuel className="w-3.5 h-3.5" />,
    },
    {
      id: 'masters',
      label: 'Fleet Masters',
      shortLabel: 'Masters',
      icon: <Database className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="flex flex-col liquid-glass rounded-3xl overflow-hidden">
      {/* Apple Music–Style Floating Liquid Glass Segmented Switcher */}
      <div className="p-2.5 border-b border-[#E2ECE7]/80 bg-white/50 backdrop-blur-md">
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#E8F1EC]/70 border border-[#D7E7DE]/80">
          {views.map((view) => {
            const active = activeView === view.id;
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => onChangeView(view.id)}
                className={`relative flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'text-[#0A1F16]' : 'text-[#4A6659] hover:text-[#0A1F16]'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="workspaceViewPill"
                    className="absolute inset-0 bg-white rounded-xl shadow-[0_2px_10px_rgba(10,31,22,0.08)] border border-[#E2ECE7]"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  />
                )}
                <span
                  className={`relative z-10 ${
                    active ? 'text-[#059669]' : 'text-[#4A6659]'
                  }`}
                >
                  {view.icon}
                </span>
                <span className="relative z-10 sm:hidden whitespace-nowrap">
                  {view.shortLabel}
                </span>
                <span className="relative z-10 hidden sm:inline whitespace-nowrap">
                  {view.label}
                </span>
                {view.badge !== undefined && (
                  <span className="relative z-10 px-1.5 py-0.2 rounded-full text-[10px] font-mono-tabular font-bold bg-amber-100 text-amber-800">
                    {view.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Focused View Content — uncluttered & high-signal */}
      <div className="p-4 sm:p-5">
        {activeView === 'overview' && (
          <div className="space-y-5">
            {/* 1. Selected Tire Telemetry or Priority Watchlist */}
            <section id="section-tires" className="scroll-mt-24">
              <TireInspectorPanel
                vehicle={vehicle}
                allVehicleTires={vehicleTires}
                selectedTires={selectedTires}
                tireHistory={tireHistory}
                pairMode={pairMode}
                onSwitchToSingleMode={onSwitchToSingleMode}
                onSelectTireFromOverview={onSelectTireFromOverview}
                onOpenReplaceModal={onOpenReplaceModal}
                onUpdateTargetKm={onUpdateTireTarget}
              />
            </section>

            <div className="border-t border-[#E2ECE7]/80" />

            {/* 2. Compact 2x2 Oil & Grease Grid */}
            <section id="section-oil" className="scroll-mt-24">
              <OilTrackerPanel
                vehicle={vehicle}
                oilServices={oilServices}
                onLogService={onLogOilService}
                onUpdateInterval={onUpdateOilInterval}
              />
            </section>

            <div className="border-t border-[#E2ECE7]/80" />

            {/* 3. Clean Last 3 Handover Trips Preview (Full Trip Form & Ledger live in Quick Action / Diesel & Trips) */}
            <section id="section-trips" className="space-y-2.5 scroll-mt-24">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Route className="w-4 h-4 text-[#059669]" />
                  <h3 className="text-sm font-bold text-[#0A1F16]">
                    Recent Handovers
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenQuickTrip}
                    className="px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-semibold text-[#059669] hover:bg-[#D1FAE5] cursor-pointer"
                  >
                    + Log Trip
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeView('diesel_trips')}
                    className="text-[11px] font-semibold text-[#4A6659] hover:text-[#059669] cursor-pointer"
                  >
                    All Diesel &amp; Trips →
                  </button>
                </div>
              </div>

              {recentVehicleTrips.length === 0 ? (
                <div className="p-3.5 rounded-2xl bg-white/70 border border-[#E2ECE7] text-xs text-[#4A6659]">
                  No completed handover trips recorded for {vehicle.reg_number} yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {recentVehicleTrips.map((trip) => {
                    const drv = driverMap.get(trip.driver_id);
                    return (
                      <button
                        key={trip.id}
                        type="button"
                        onClick={() => onSelectTrip(trip)}
                        className="w-full p-3 rounded-2xl bg-white/80 border border-[#E2ECE7] hover:border-[#059669] text-left text-xs transition-all cursor-pointer group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#0A1F16] truncate">
                            {trip.route}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono-tabular font-bold text-[#059669] shrink-0">
                            {formatMileage(trip.avg_mileage)}
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#4A6659] group-hover:text-[#059669]" />
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-[#4A6659]">
                          <span>
                            {drv?.name ?? 'Unknown'} · {formatShortDate(trip.completed_at)}
                          </span>
                          <span className="font-mono-tabular">
                            {formatKm(trip.distance_km)} · {trip.diesel_liters} L
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeView === 'diesel_trips' && (
          <DieselTripMasterPanel
            vehicles={vehicles}
            drivers={drivers}
            routes={routes}
            trips={trips}
            selectedVehicleId={vehicle.id}
            onSelectTrip={onSelectTrip}
            onOpenQuickTrip={onOpenQuickTrip}
          />
        )}

        {activeView === 'masters' && (
          <MastersPanel
            routes={routes}
            drivers={drivers}
            trips={trips}
            summaries={summaries}
            onAddRoute={onAddRoute}
            onUpdateRoute={onUpdateRoute}
            onDeleteRoute={onDeleteRoute}
            onAddDriver={onAddDriver}
            onUpdateDriver={onUpdateDriver}
            onSelectVehicle={(id) => {
              onSelectVehicle(id);
              onChangeView('overview');
            }}
            onAddVehicle={onOpenAddVehicle}
          />
        )}
      </div>
    </div>
  );
};
