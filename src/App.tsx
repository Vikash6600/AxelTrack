import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { LorryChassisBay } from './components/chassis/LorryChassisBay';
import { TireReplacementModal } from './components/chassis/TireReplacementModal';
import { DieselTripMasterPanel } from './components/dashboard/DieselTripMasterPanel';
import { QuickOilModal } from './components/dashboard/QuickOilModal';
import { QuickTripModal } from './components/dashboard/QuickTripModal';
import { TripDetailModal } from './components/dashboard/TripDetailModal';
import { VehicleConfigModal } from './components/fleet/VehicleConfigModal';
import { OilTrackerPanel } from './components/inspector/OilTrackerPanel';
import { TireInspectorPanel } from './components/inspector/TireInspectorPanel';
import {
  GlassTabBar,
  type AppScreenTab,
} from './components/layout/GlassTabBar';
import { MobileBottomSheet } from './components/layout/MobileBottomSheet';
import { TopTelemetryBar } from './components/layout/TopTelemetryBar';
import { MastersPanel } from './components/masters/MastersPanel';
import { HomeScreen } from './components/screens/HomeScreen';
import { InsightsScreen } from './components/screens/InsightsScreen';
import { FleetProvider, useFleetStore } from './store/useFleetStore';
import { ThemeProvider } from './store/useTheme';
import type { TirePosition, Trip } from './types/fleet';
import { formatTirePositionName } from './utils/axleLayouts';
import {
  computeTireTelemetry,
  computeVehicleFleetSummary,
} from './utils/telemetry';

function useIsMobileLayout(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isMobile;
}

const FleetWorkspace: React.FC = () => {
  const {
    state,
    addVehicle,
    updateVehicle,
    addRoute,
    updateRoute,
    deleteRoute,
    addDriver,
    updateDriver,
    replaceTires,
    updateTireTarget,
    logOilService,
    updateOilInterval,
    logTrip,
    resetDemoData,
  } = useFleetStore();

  const isMobile = useIsMobileLayout();

  const [activeTab, setActiveTab] = useState<AppScreenTab>('home');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    state.vehicles[0]?.id ?? ''
  );
  const [pairMode, setPairMode] = useState(true);
  const [selectedAnchorTireId, setSelectedAnchorTireId] = useState<
    string | null
  >(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const [replaceModalOpen, setReplaceModalOpen] = useState(false);
  const [quickTripOpen, setQuickTripOpen] = useState(false);
  const [quickOilOpen, setQuickOilOpen] = useState(false);
  const [vehicleModalMode, setVehicleModalMode] = useState<
    'add' | 'edit' | null
  >(null);
  const [selectedTripForDetail, setSelectedTripForDetail] =
    useState<Trip | null>(null);
  const [justReplacedIds, setJustReplacedIds] = useState<Set<string>>(
    () => new Set()
  );

  const fleetSummaries = useMemo(() => {
    return state.vehicles.map((v) =>
      computeVehicleFleetSummary(
        v,
        state.tire_positions.filter((t) => t.vehicle_id === v.id),
        state.oil_services.filter((o) => o.vehicle_id === v.id),
        state.trips.filter((tr) => tr.vehicle_id === v.id)
      )
    );
  }, [
    state.vehicles,
    state.tire_positions,
    state.oil_services,
    state.trips,
  ]);

  const fleetDieselStats = useMemo(() => {
    const totalDist = state.trips.reduce(
      (s, t) => s + Math.max(0, t.distance_km),
      0
    );
    const totalDiesel = state.trips.reduce(
      (s, t) => s + Math.max(0, t.diesel_liters),
      0
    );
    return {
      totalDistanceKm: totalDist,
      totalDieselLiters: totalDiesel,
      avgMileage: totalDiesel > 0 ? totalDist / totalDiesel : 0,
    };
  }, [state.trips]);

  const selectedVehicle = useMemo(
    () =>
      state.vehicles.find((v) => v.id === selectedVehicleId) ??
      state.vehicles[0],
    [state.vehicles, selectedVehicleId]
  );

  const selectedSummary = useMemo(
    () =>
      fleetSummaries.find((s) => s.vehicle.id === selectedVehicle?.id) ??
      fleetSummaries[0],
    [fleetSummaries, selectedVehicle]
  );

  const vehicleTires = useMemo(
    () =>
      selectedVehicle
        ? state.tire_positions.filter((t) => t.vehicle_id === selectedVehicle.id)
        : [],
    [state.tire_positions, selectedVehicle]
  );

  const vehicleHistory = useMemo(
    () =>
      selectedVehicle
        ? state.tire_history.filter((h) => h.vehicle_id === selectedVehicle.id)
        : [],
    [state.tire_history, selectedVehicle]
  );

  const vehicleOils = useMemo(
    () =>
      selectedVehicle
        ? state.oil_services.filter((o) => o.vehicle_id === selectedVehicle.id)
        : [],
    [state.oil_services, selectedVehicle]
  );

  const selectedTires = useMemo(() => {
    if (!selectedAnchorTireId) return [];
    const anchor = vehicleTires.find((t) => t.id === selectedAnchorTireId);
    if (!anchor) return [];
    if (pairMode && anchor.sub_position !== 'single') {
      return vehicleTires.filter((t) => t.pair_id === anchor.pair_id);
    }
    return [anchor];
  }, [selectedAnchorTireId, vehicleTires, pairMode]);

  const selectedTireIds = useMemo(
    () => new Set(selectedTires.map((t) => t.id)),
    [selectedTires]
  );

  const handleSelectVehicle = useCallback((vehicleId: string) => {
    setSelectedVehicleId(vehicleId);
    setSelectedAnchorTireId(null);
    setMobileSheetOpen(false);
  }, []);

  const handleSelectTire = useCallback(
    (tire: TirePosition) => {
      setSelectedAnchorTireId(tire.id);
      if (isMobile) {
        setMobileSheetOpen(true);
      }
    },
    [isMobile]
  );

  const handleClearSelection = useCallback(() => {
    setSelectedAnchorTireId(null);
    setMobileSheetOpen(false);
  }, []);

  const handleOpenChassis = useCallback((tire?: TirePosition) => {
    setActiveTab('chassis');
    if (tire) {
      setSelectedAnchorTireId(tire.id);
    }
  }, []);

  const handleQuickTireReplace = useCallback(() => {
    if (!selectedVehicle || vehicleTires.length === 0) return;

    if (selectedTires.length > 0) {
      setReplaceModalOpen(true);
      return;
    }

    const mostWorn = [...vehicleTires].sort(
      (a, b) =>
        computeTireTelemetry(b, selectedVehicle.current_odometer).percentUsed -
        computeTireTelemetry(a, selectedVehicle.current_odometer).percentUsed
    )[0];

    if (mostWorn) {
      setSelectedAnchorTireId(mostWorn.id);
      setActiveTab('chassis');
      setReplaceModalOpen(true);
    }
  }, [selectedVehicle, vehicleTires, selectedTires]);

  const handleConfirmReplacement = useCallback(
    (payload: {
      tire_type: 'Original' | 'Retreaded';
      brand: string;
      fitted_odo: number;
      fitted_date: string;
      target_km: number;
    }) => {
      if (!selectedVehicle || selectedTires.length === 0) return;
      const ids = selectedTires.map((t) => t.id);

      replaceTires({
        vehicleId: selectedVehicle.id,
        positionIds: ids,
        ...payload,
      });

      setReplaceModalOpen(false);
      setJustReplacedIds(new Set(ids));
      window.setTimeout(() => {
        setJustReplacedIds(new Set());
      }, 1300);
    },
    [selectedVehicle, selectedTires, replaceTires]
  );

  if (!selectedVehicle) return null;

  const mobileSheetTitle =
    selectedTires.length > 0
      ? formatTirePositionName(
          selectedVehicle.wheel_config,
          selectedTires[0],
          pairMode && selectedTires.length > 1
        )
      : 'Tire Telemetry';

  const tripDetailVehicle = selectedTripForDetail
    ? state.vehicles.find((v) => v.id === selectedTripForDetail.vehicle_id)
    : undefined;
  const tripDetailDriver = selectedTripForDetail
    ? state.drivers.find((d) => d.id === selectedTripForDetail.driver_id)
    : undefined;

  return (
    <div className="min-h-screen flex flex-col app-mesh-bg pb-28">
      <TopTelemetryBar
        vehicles={state.vehicles}
        selectedVehicle={selectedVehicle}
        tireAlertCount={selectedSummary?.tireAlerts ?? 0}
        oilAlertCount={selectedSummary?.oilAlerts ?? 0}
        onSelectVehicle={handleSelectVehicle}
        onOpenEditVehicle={() => setVehicleModalMode('edit')}
        onResetDemo={() => {
          resetDemoData();
          setSelectedAnchorTireId(null);
          setMobileSheetOpen(false);
        }}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-5">
        <AnimatePresence mode="wait">
          {/* SCREEN 1: BOREWISE-STYLE HOME */}
          {activeTab === 'home' && (
            <motion.div
              key="screen-home"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <HomeScreen
                vehicles={state.vehicles}
                summaries={fleetSummaries}
                selectedVehicle={selectedVehicle}
                tires={state.tire_positions}
                oils={state.oil_services}
                trips={state.trips}
                routes={state.routes}
                fleetAvgMileage={fleetDieselStats.avgMileage}
                fleetTotalDieselLiters={fleetDieselStats.totalDieselLiters}
                fleetTotalDistanceKm={fleetDieselStats.totalDistanceKm}
                onSelectVehicle={handleSelectVehicle}
                onOpenChassis={handleOpenChassis}
                onOpenInsights={() => setActiveTab('insights')}
                onOpenTrips={() => setActiveTab('trips_diesel')}
                onQuickTrip={() => setQuickTripOpen(true)}
                onQuickOil={() => setQuickOilOpen(true)}
                onQuickTireReplace={handleQuickTireReplace}
                onAddVehicle={() => setVehicleModalMode('add')}
              />
            </motion.div>
          )}

          {/* SCREEN 2: INTERACTIVE CHASSIS, TIRE INSPECTOR & OIL/GREASE BAY */}
          {activeTab === 'chassis' && (
            <motion.div
              key="screen-chassis"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
            >
              <section className="lg:col-span-5 lg:sticky lg:top-[76px] lg:h-[min(calc(100vh-160px),610px)]">
                <LorryChassisBay
                  vehicle={selectedVehicle}
                  tires={vehicleTires}
                  selectedTireIds={selectedTireIds}
                  pairMode={pairMode}
                  onTogglePairMode={setPairMode}
                  justReplacedIds={justReplacedIds}
                  onSelectTire={handleSelectTire}
                  onClearSelection={handleClearSelection}
                  compactMobile={isMobile}
                />
              </section>

              <section className="lg:col-span-7 space-y-4">
                {!(isMobile && mobileSheetOpen && selectedTires.length > 0) && (
                  <div className="rounded-3xl p-4 sm:p-5 liquid-glass">
                    <TireInspectorPanel
                      vehicle={selectedVehicle}
                      allVehicleTires={vehicleTires}
                      selectedTires={selectedTires}
                      tireHistory={vehicleHistory}
                      pairMode={pairMode}
                      onSwitchToSingleMode={() => setPairMode(false)}
                      onSelectTireFromOverview={handleSelectTire}
                      onOpenReplaceModal={() => setReplaceModalOpen(true)}
                      onUpdateTargetKm={updateTireTarget}
                    />
                  </div>
                )}

                <div className="rounded-3xl p-4 sm:p-5 liquid-glass">
                  <OilTrackerPanel
                    vehicle={selectedVehicle}
                    oilServices={vehicleOils}
                    onLogService={logOilService}
                    onUpdateInterval={updateOilInterval}
                  />
                </div>
              </section>
            </motion.div>
          )}

          {/* SCREEN 3: FLEET INSIGHTS */}
          {activeTab === 'insights' && (
            <motion.div
              key="screen-insights"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <InsightsScreen
                vehicles={state.vehicles}
                summaries={fleetSummaries}
                drivers={state.drivers}
                routes={state.routes}
                trips={state.trips}
                tireHistory={state.tire_history}
                onSelectTrip={setSelectedTripForDetail}
                onSelectVehicle={(id) => {
                  handleSelectVehicle(id);
                  setActiveTab('chassis');
                }}
              />
            </motion.div>
          )}

          {/* SCREEN 4: DIESEL & TRIP DETAILS MASTER */}
          {activeTab === 'trips_diesel' && (
            <motion.div
              key="screen-trips"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <DieselTripMasterPanel
                vehicles={state.vehicles}
                drivers={state.drivers}
                routes={state.routes}
                trips={state.trips}
                selectedVehicleId={selectedVehicle.id}
                onSelectTrip={setSelectedTripForDetail}
                onOpenQuickTrip={() => setQuickTripOpen(true)}
              />
            </motion.div>
          )}

          {/* SCREEN 5: FLEET MASTERS (ROUTES, DRIVERS, LORRIES) */}
          {activeTab === 'masters' && (
            <motion.div
              key="screen-masters"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <MastersPanel
                routes={state.routes}
                drivers={state.drivers}
                trips={state.trips}
                summaries={fleetSummaries}
                onAddRoute={addRoute}
                onUpdateRoute={updateRoute}
                onDeleteRoute={deleteRoute}
                onAddDriver={addDriver}
                onUpdateDriver={updateDriver}
                onSelectVehicle={(id) => {
                  handleSelectVehicle(id);
                  setActiveTab('chassis');
                }}
                onAddVehicle={() => setVehicleModalMode('add')}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Borewise Floating Apple Music–style Bottom GlassTabBar */}
      {!(isMobile && mobileSheetOpen) && (
        <GlassTabBar
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          alertCount={
            (selectedSummary?.tireAlerts ?? 0) +
            (selectedSummary?.oilAlerts ?? 0)
          }
        />
      )}

      {/* Mobile Spring-Animated Bottom Sheet for Chassis Tire Tap */}
      <MobileBottomSheet
        isOpen={
          isMobile &&
          activeTab === 'chassis' &&
          mobileSheetOpen &&
          selectedTires.length > 0
        }
        title={mobileSheetTitle}
        onClose={() => setMobileSheetOpen(false)}
      >
        <TireInspectorPanel
          vehicle={selectedVehicle}
          allVehicleTires={vehicleTires}
          selectedTires={selectedTires}
          tireHistory={vehicleHistory}
          pairMode={pairMode}
          onSwitchToSingleMode={() => setPairMode(false)}
          onSelectTireFromOverview={handleSelectTire}
          onOpenReplaceModal={() => setReplaceModalOpen(true)}
          onUpdateTargetKm={updateTireTarget}
        />
      </MobileBottomSheet>

      {/* Dedicated Quick Action Modals */}
      {quickTripOpen && (
        <QuickTripModal
          isOpen={quickTripOpen}
          vehicles={state.vehicles}
          defaultVehicleId={selectedVehicle.id}
          drivers={state.drivers}
          routes={state.routes}
          onClose={() => setQuickTripOpen(false)}
          onLogTrip={logTrip}
        />
      )}

      {quickOilOpen && (
        <QuickOilModal
          isOpen={quickOilOpen}
          vehicle={selectedVehicle}
          oilServices={vehicleOils}
          onClose={() => setQuickOilOpen(false)}
          onConfirm={logOilService}
        />
      )}

      {replaceModalOpen && selectedTires.length > 0 && (
        <TireReplacementModal
          isOpen={replaceModalOpen}
          vehicle={selectedVehicle}
          selectedTires={selectedTires}
          pairMode={pairMode}
          onClose={() => setReplaceModalOpen(false)}
          onConfirm={handleConfirmReplacement}
        />
      )}

      {vehicleModalMode && (
        <VehicleConfigModal
          isOpen={true}
          mode={vehicleModalMode}
          initialVehicle={
            vehicleModalMode === 'edit' ? selectedVehicle : undefined
          }
          onClose={() => setVehicleModalMode(null)}
          onSave={(payload) => {
            if (vehicleModalMode === 'add') {
              const created = addVehicle(payload);
              setSelectedVehicleId(created.id);
              setSelectedAnchorTireId(null);
            } else {
              updateVehicle(selectedVehicle.id, payload);
              setSelectedAnchorTireId(null);
            }
            setVehicleModalMode(null);
          }}
        />
      )}

      {selectedTripForDetail && (
        <TripDetailModal
          trip={selectedTripForDetail}
          vehicle={tripDetailVehicle}
          driver={tripDetailDriver}
          routes={state.routes}
          onClose={() => setSelectedTripForDetail(null)}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <FleetProvider>
          <FleetWorkspace />
        </FleetProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
