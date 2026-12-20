import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { Disc, Droplets, SlidersHorizontal } from 'lucide-react';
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
import { ScrollHeader } from './components/layout/ScrollHeader';
import {
  SideMenuDrawer,
  type WebRouteTarget,
} from './components/layout/SideMenuDrawer';
import { MastersPanel, type MasterTab } from './components/masters/MastersPanel';
import { HomeScreen } from './components/screens/HomeScreen';
import { InsightsScreen } from './components/screens/InsightsScreen';
import { MasterSettingsScreen } from './components/screens/MasterSettingsScreen';
import { AuthGate } from './components/auth/AuthGate';
import { FleetProvider, useFleetStore } from './store/useFleetStore';
import { AuthProvider } from './store/useAuth';
import { ThemeProvider } from './store/useTheme';
import type { TirePosition, Trip } from './types/fleet';
import {
  formatTirePositionName,
  getWheelConfigMeta,
} from './utils/axleLayouts';
import { formatKm } from './utils/format';
import { computeVehicleFleetSummary } from './utils/telemetry';

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatTodayLabel(): string {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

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

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AppScreenTab>('home');
  const [manageSubTab, setManageSubTab] = useState<'tyre' | 'oil'>('tyre');
  const [masterSubTab, setMasterSubTab] = useState<MasterTab>('lorries');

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

  const handleOpenManage = useCallback(
    (sub: 'tyre' | 'oil', tire?: TirePosition) => {
      setManageSubTab(sub);
      setActiveTab('manage');
      if (tire) {
        setSelectedAnchorTireId(tire.id);
      }
    },
    []
  );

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

  const handleDrawerNav = (target: WebRouteTarget) => {
    if (target.kind === 'tab') {
      if (target.tab === 'manage' && target.manageSub) {
        setManageSubTab(target.manageSub);
      }
      setActiveTab(target.tab);
    } else if (target.kind === 'master') {
      setMasterSubTab(target.section);
      setActiveTab('masters');
    } else if (target.kind === 'settings') {
      setActiveTab('settings');
    }
  };

  const wheelMeta = selectedVehicle
    ? getWheelConfigMeta(selectedVehicle.wheel_config)
    : null;

  const mobileSheetTitle =
    selectedVehicle && selectedTires.length > 0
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

  const headerCaption =
    activeTab === 'home'
      ? formatTodayLabel()
      : activeTab === 'manage' && selectedVehicle
      ? formatKm(selectedVehicle.current_odometer)
      : 'AxlePulse Fleet';

  const headerLabel =
    activeTab === 'home'
      ? getGreeting()
      : activeTab === 'manage' && selectedVehicle && wheelMeta
      ? `${selectedVehicle.reg_number} · ${wheelMeta.badge}`
      : 'AxlePulse';

  const drawerActiveKey =
    activeTab === 'manage'
      ? `manage-${manageSubTab}`
      : activeTab === 'masters'
      ? `master-${masterSubTab}`
      : activeTab;

  return (
    <div className="min-h-screen flex flex-col app-mesh-bg pb-28">
      <SideMenuDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeKey={drawerActiveKey}
        tireAlerts={selectedSummary?.tireAlerts ?? 0}
        oilAlerts={selectedSummary?.oilAlerts ?? 0}
        onNavigate={handleDrawerNav}
      />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 pt-4 sm:pt-5 space-y-4">
        {/* Scrollable top row inside main canvas (scrolls cleanly away with content) */}
        <ScrollHeader
          caption={headerCaption}
          label={headerLabel}
          onOpenMenu={() => setDrawerOpen(true)}
        />

        <AnimatePresence mode="wait">
          {/* SCREEN 1: TRUCK AT GLANCE HOME */}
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
                drivers={state.drivers}
                summaries={fleetSummaries}
                tires={state.tire_positions}
                oils={state.oil_services}
                trips={state.trips}
                routes={state.routes}
                fleetAvgMileage={fleetDieselStats.avgMileage}
                fleetTotalDieselLiters={fleetDieselStats.totalDieselLiters}
                fleetTotalDistanceKm={fleetDieselStats.totalDistanceKm}
                onSelectVehicle={handleSelectVehicle}
                onOpenManage={handleOpenManage}
                onOpenInsights={() => setActiveTab('insights')}
                onOpenTrips={() => setActiveTab('trips_diesel')}
                onOpenLastTrip={(trip) => setSelectedTripForDetail(trip)}
                onQuickTrip={() => setQuickTripOpen(true)}
              />
            </motion.div>
          )}

          {/* SCREEN 2: UNIFIED MANAGEMENT (TYRE MANAGEMENT | OIL & GREASE SPLIT) */}
          {activeTab === 'manage' && (
            <motion.div
              key="screen-manage"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {!selectedVehicle ? (
                <div className="rounded-3xl p-8 liquid-glass text-center space-y-3 max-w-lg mx-auto my-8">
                  <h2 className="text-lg font-extrabold" style={{ color: 'var(--ink)' }}>
                    No Lorries Added Yet
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    Add your first 10W–16W lorry to inspect axle tyres, oil intervals, and round trips.
                  </p>
                  <button
                    type="button"
                    onClick={() => setVehicleModalMode('add')}
                    className="px-5 py-2.5 rounded-2xl text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
                  >
                    + Add First Lorry
                  </button>
                </div>
              ) : (
                <>
                  {/* Header + Vehicle Selector + Edit */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1
                      className="text-2xl sm:text-3xl font-extrabold tracking-tight"
                      style={{ color: 'var(--ink)' }}
                    >
                      Management
                    </h1>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 overflow-x-auto">
                        {state.vehicles.map((v) => {
                          const active = v.id === selectedVehicle.id;
                          const m = getWheelConfigMeta(v.wheel_config);
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => handleSelectVehicle(v.id)}
                              className="px-3 py-1.5 rounded-full text-xs font-bold font-mono-tabular border cursor-pointer shrink-0 transition-colors"
                              style={{
                                backgroundColor: active
                                  ? 'var(--accent)'
                                  : 'var(--surface)',
                                borderColor: active
                                  ? 'var(--accent)'
                                  : 'var(--line)',
                                color: active
                                  ? 'var(--on-accent)'
                                  : 'var(--ink)',
                              }}
                            >
                              {v.reg_number} · {m.badge}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => setVehicleModalMode('edit')}
                        className="p-2 rounded-full liquid-glass cursor-pointer"
                        style={{ color: 'var(--accent-strong)' }}
                        title="Edit lorry wheel layout & odometer"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Separate Tyre Management vs Oil & Grease Switcher */}
                  <div className="max-w-[460px] grid grid-cols-2 gap-1.5 p-1.5 rounded-[20px] liquid-glass">
                    <button
                      type="button"
                      onClick={() => setManageSubTab('tyre')}
                      className="py-2 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
                      style={{
                        backgroundColor:
                          manageSubTab === 'tyre' ? 'var(--accent)' : 'transparent',
                        color:
                          manageSubTab === 'tyre'
                            ? 'var(--on-accent)'
                            : 'var(--ink-muted)',
                      }}
                    >
                      <Disc className="w-4 h-4" />
                      Tyre Management
                    </button>
                    <button
                      type="button"
                      onClick={() => setManageSubTab('oil')}
                      className="py-2 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
                      style={{
                        backgroundColor:
                          manageSubTab === 'oil' ? 'var(--accent)' : 'transparent',
                        color:
                          manageSubTab === 'oil'
                            ? 'var(--on-accent)'
                            : 'var(--ink-muted)',
                      }}
                    >
                      <Droplets className="w-4 h-4" />
                      Oil &amp; Grease
                    </button>
                  </div>

                  {manageSubTab === 'tyre' ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                      <section className="lg:col-span-5 lg:sticky lg:top-6 lg:h-[min(calc(100vh-140px),610px)]">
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

                      <section className="lg:col-span-7">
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
                      </section>
                    </div>
                  ) : (
                    <div className="rounded-3xl p-4 sm:p-5 liquid-glass max-w-[820px]">
                      <OilTrackerPanel
                        vehicle={selectedVehicle}
                        oilServices={vehicleOils}
                        onLogService={logOilService}
                        onUpdateInterval={updateOilInterval}
                      />
                    </div>
                  )}
                </>
              )}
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
                  handleOpenManage('tyre');
                }}
              />
            </motion.div>
          )}

          {/* SCREEN 4: DIESEL & TRIPS */}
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
                selectedVehicleId={selectedVehicle?.id ?? ''}
                onSelectTrip={setSelectedTripForDetail}
                onOpenQuickTrip={() => setQuickTripOpen(true)}
              />
            </motion.div>
          )}

          {/* SIDE MENU SCREEN: MASTERS */}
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
                vehicles={state.vehicles}
                tirePositions={state.tire_positions}
                tireHistory={state.tire_history}
                activeSubTab={masterSubTab}
                onSubTabChange={setMasterSubTab}
                summaries={fleetSummaries}
                onAddRoute={addRoute}
                onUpdateRoute={updateRoute}
                onDeleteRoute={deleteRoute}
                onAddDriver={addDriver}
                onUpdateDriver={updateDriver}
                onSelectVehicle={(id) => {
                  handleSelectVehicle(id);
                  handleOpenManage('tyre');
                }}
                onAddVehicle={() => setVehicleModalMode('add')}
              />
            </motion.div>
          )}

          {/* SIDE MENU SCREEN: MASTER SETTINGS */}
          {activeTab === 'settings' && (
            <motion.div
              key="screen-settings"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <MasterSettingsScreen
                onBackHome={() => setActiveTab('home')}
                onResetDemo={() => {
                  resetDemoData();
                  setSelectedAnchorTireId(null);
                  setMobileSheetOpen(false);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* 4-Tab Floating GlassTabBar */}
      {!(isMobile && mobileSheetOpen) && (
        <GlassTabBar
          activeTab={activeTab}
          onChangeTab={(tab) => setActiveTab(tab)}
          alertCount={
            (selectedSummary?.tireAlerts ?? 0) +
            (selectedSummary?.oilAlerts ?? 0)
          }
        />
      )}

      {/* Mobile Spring-Animated Bottom Sheet for Chassis Tire Tap */}
      {selectedVehicle && (
        <MobileBottomSheet
          isOpen={
            isMobile &&
            activeTab === 'manage' &&
            manageSubTab === 'tyre' &&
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
      )}

      {/* Modals */}
      {quickTripOpen && selectedVehicle && (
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

      {quickOilOpen && selectedVehicle && (
        <QuickOilModal
          isOpen={quickOilOpen}
          vehicle={selectedVehicle}
          oilServices={vehicleOils}
          onClose={() => setQuickOilOpen(false)}
          onConfirm={logOilService}
        />
      )}

      {replaceModalOpen && selectedVehicle && selectedTires.length > 0 && (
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
            } else if (selectedVehicle) {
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
        <AuthProvider>
          <AuthGate>
            <FleetProvider>
              <FleetWorkspace />
            </FleetProvider>
          </AuthGate>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
