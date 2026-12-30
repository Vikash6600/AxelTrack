import { applyTrip, calculateTrip, correctTrip, type TripReadings, type TripResult } from '../utils/tripRecords';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  getActiveSupabaseContext,
  dispatchMutationRemote,
  fetchSnapshotRemote,
  flushOutboxRemote,
  isApiConfigured,
  createMutationId, fleetScope, sync, hydrateApiBaseUrl,
  subscribeBackendContext,
} from '../api/fleetApi';
import {
  buildDefaultOilServices,
  createSeedFleetState,
} from '../data/seedFleet';
import type {
  Driver,
  FleetState,
  RouteMaster,
  TireHistoryRecord,
  TirePosition,
  TireType,
  Vehicle,
  WheelConfig,
} from '../types/fleet';
import { getExpectedTireSlots } from '../utils/axleLayouts';
import { setFocusedTireId } from './tireFocusStore';
import { todayIsoDate } from '../utils/format';
import {
  computeVehicleFleetSummary,
  DEFAULT_TIRE_TARGET_KM,
  type VehicleFleetSummary,
} from '../utils/telemetry';

const STORAGE_KEY = 'axlepulse_mobile_fleet_v1';

export interface AddVehicleInput {
  reg_number: string;
  wheel_config: WheelConfig;
  current_odometer: number;
  active_route: string;
  status: Vehicle['status'];
  model_name?: string;
}

export interface ReplaceTiresInput {
  vehicleId: string;
  positionIds: string[];
  tire_type: TireType;
  brand: string;
  fitted_odo: number;
  fitted_date: string;
  target_km: number;
}

export interface LogOilServiceInput {
  serviceId: string;
  changed_odo: number;
  changed_date: string;
  brand_note?: string;
}

export interface LogTripInput {
  vehicle_id: string;
  driver_id?: string;
  new_driver_name?: string;
  new_driver_phone?: string;
  route_id?: string;
  route: string;
  start_odo: number;
  end_odo: number;
  diesel_liters: number;
  completed_at: string;
  notes?: string;
}

export interface RouteInput {
  name: string;
  approx_distance_km: number;
  target_mileage_kml: number;
}

interface FleetContextValue {
  state: FleetState;
  hydrated: boolean;
  selectedVehicleId: string;
  selectedVehicle: Vehicle | undefined;
  fleetSummaries: VehicleFleetSummary[];
  selectedSummary: VehicleFleetSummary | undefined;
  selectVehicle: (vehicleId: string) => void;
  addVehicle: (input: AddVehicleInput) => Vehicle;
  updateVehicle: (
    vehicleId: string,
    patch: Partial<Omit<Vehicle, 'id'>>
  ) => void;
  addRoute: (input: RouteInput) => RouteMaster;
  updateRoute: (routeId: string, input: RouteInput) => void;
  deleteRoute: (routeId: string) => void;
  addDriver: (input: { name: string; phone: string }) => Driver;
  updateDriver: (
    driverId: string,
    input: { name: string; phone: string }
  ) => void;
  replaceTires: (input: ReplaceTiresInput) => void;
  updateTireTarget: (positionIds: string[], targetKm: number) => void;
  logOilService: (input: LogOilServiceInput) => void;
  updateOilInterval: (serviceId: string, intervalKm: number) => void;
  logTrip: (input: LogTripInput) => TripResult;
  canEditTrips: boolean;
  updateTrip: (tripId: string, readings: TripReadings) => TripResult;
  resetDemoData: () => void;
}

const FleetContext = createContext<FleetContextValue | null>(null);

function reconcileTiresForVehicle(
  existingTires: TirePosition[],
  vehicleId: string,
  wheelConfig: WheelConfig,
  currentOdometer: number
): TirePosition[] {
  const otherTires = existingTires.filter((t) => t.vehicle_id !== vehicleId);
  const currentForVehicle = existingTires.filter((t) => t.vehicle_id === vehicleId);
  const byId = new Map(currentForVehicle.map((t) => [t.id, t]));
  const expectedSlots = getExpectedTireSlots(vehicleId, wheelConfig);
  const today = todayIsoDate();

  const nextForVehicle: TirePosition[] = expectedSlots.map((slot) => {
    const existing = byId.get(slot.id);
    if (existing) return existing;
    return {
      id: slot.id,
      vehicle_id: vehicleId,
      axle_id: slot.axle_id,
      side: slot.side,
      sub_position: slot.sub_position,
      pair_id: slot.pair_id,
      tire_type: 'Original',
      brand: 'MRF Muscle Lug 295/90R20',
      fitted_odo: currentOdometer,
      fitted_date: today,
      target_km: DEFAULT_TIRE_TARGET_KM.Original,
    };
  });

  return [...otherTires, ...nextForVehicle];
}

function createEmptyFleetState(): FleetState {
  return {
    vehicles: [],
    routes: [],
    drivers: [],
    trips: [],
    tire_positions: [],
    tire_history: [],
    oil_services: [],
  };
}

export const FleetProvider: React.FC<{ children: React.ReactNode }> = ({children}) => {
  const scope = React.useSyncExternalStore(subscribeBackendContext, fleetScope, fleetScope);
  const [ready, setReady] = useState(false);
  useEffect(() => { void hydrateApiBaseUrl().then(() => setReady(true)); }, []);
  if (!ready) return null;
  return <ScopedFleet key={scope} scope={scope}>{children}</ScopedFleet>;
};

const ScopedFleet: React.FC<{ children: React.ReactNode; scope: string }> = ({children, scope}) => {
  const [state, setState] = useState<FleetState>(createEmptyFleetState);
  const [hydrated, setHydrated] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const cacheReadable = React.useRef(false);
  const key = STORAGE_KEY + ':' + scope;

  useEffect(() => {
    let cancelled = false;
    let running = false;
    const active = () => !cancelled && fleetScope() === scope;
    async function refresh() {
      if (running || !active() || !isApiConfigured()) return;
      running = true;
      const version = sync.version();
      try {
        const {remaining} = await flushOutboxRemote();
        if (remaining || !active() || sync.version() !== version) return;
        const snap = await fetchSnapshotRemote();
        if (active() && sync.version() === version && snap?.data && Array.isArray(snap.data.vehicles)) {
          setState(snap.data);
          setSelectedVehicleId(cur => snap.data.vehicles.some(v => v.id === cur) ? cur : snap.data.vehicles[0]?.id ?? '');
          sync.report(scope, 'Synced');
        }
      } catch {
        if (active()) sync.report(scope, 'Offline · Retry');
      } finally {
        running = false;
      }
    }
    async function restore() {
      try {
        const raw = await AsyncStorage.getItem(key);
        if (!active()) return;
        const data: FleetState = raw ? JSON.parse(raw) :
          isApiConfigured() ? createEmptyFleetState() : createSeedFleetState();
        if (!Object.values(data).length || !Object.keys(createEmptyFleetState()).every(
          field => Array.isArray(data[field as keyof FleetState])
        )) throw new Error('Invalid fleet cache');
        cacheReadable.current = true;
        setState(data);
        setSelectedVehicleId(data.vehicles[0]?.id ?? '');
      } catch {
        if (active()) sync.report(scope, 'Could not read local fleet');
      }
      if (active()) {
        setHydrated(true);
        void refresh();
      }
    }
    void Promise.resolve().then(restore);
    const retry = () => { if (sync.status() !== 'Synced') void refresh(); };
    const timer = setInterval(retry, 60000);
    const unsubscribe = sync.onRetry(refresh);
    return () => {
      cancelled = true;
      clearInterval(timer);
      unsubscribe();
    };
  }, [key, scope]);

  useEffect(() => {
    if (!hydrated || !cacheReadable.current) return;
    AsyncStorage.setItem(key, JSON.stringify(state)).catch(() => sync.report(scope, 'Local save failed'));
  }, [state, hydrated, key, scope]);

  const selectVehicle = useCallback((id: string) => {
    setSelectedVehicleId(id);
    setFocusedTireId(null);
  }, []);

  const addVehicle = useCallback((input: AddVehicleInput): Vehicle => {
    const id = createMutationId('veh');
    const newVehicle: Vehicle = {
      id,
      reg_number: input.reg_number.trim().toUpperCase(),
      wheel_config: input.wheel_config,
      current_odometer: Math.max(0, Math.round(input.current_odometer)),
      active_route: input.active_route.trim() || 'Namakkal Yard',
      status: input.status,
      model_name: input.model_name?.trim() || undefined,
    };

    const slots = getExpectedTireSlots(id, newVehicle.wheel_config);
    const today = todayIsoDate();
    const newTires: TirePosition[] = slots.map((slot) => ({
      id: slot.id,
      vehicle_id: id,
      axle_id: slot.axle_id,
      side: slot.side,
      sub_position: slot.sub_position,
      pair_id: slot.pair_id,
      tire_type: 'Original',
      brand: 'MRF Muscle Lug 295/90R20',
      fitted_odo: newVehicle.current_odometer,
      fitted_date: today,
      target_km: DEFAULT_TIRE_TARGET_KM.Original,
    }));

    const newOils = buildDefaultOilServices(newVehicle, {
      engine_oil: { kmRun: 0, date: today, note: 'Initial fleet onboarding' },
      crown_oil: { kmRun: 0, date: today, note: 'Initial fleet onboarding' },
      gearbox_oil: { kmRun: 0, date: today, note: 'Initial fleet onboarding' },
      wheel_grease: { kmRun: 0, date: today, note: 'Initial fleet onboarding' },
    });

    setState((prev) => ({
      ...prev,
      vehicles: [...prev.vehicles, newVehicle],
      tire_positions: [...prev.tire_positions, ...newTires],
      oil_services: [...prev.oil_services, ...newOils],
    }));
    setSelectedVehicleId(id);
    setFocusedTireId(null);

    void dispatchMutationRemote('ADD_VEHICLE', { id, ...input });
    return newVehicle;
  }, []);

  const updateVehicle = useCallback(
    (vehicleId: string, patch: Partial<Omit<Vehicle, 'id'>>) => {
      void dispatchMutationRemote('UPDATE_VEHICLE', { vehicleId, patch });
      setState((prev) => {
        const existing = prev.vehicles.find((v) => v.id === vehicleId);
        if (!existing) return prev;

        const updated: Vehicle = {
          ...existing,
          ...patch,
          reg_number:
            patch.reg_number !== undefined
              ? patch.reg_number.trim().toUpperCase()
              : existing.reg_number,
          current_odometer:
            patch.current_odometer !== undefined
              ? Math.max(existing.current_odometer, Math.round(patch.current_odometer))
              : existing.current_odometer,
        };

        const vehicles = prev.vehicles.map((v) =>
          v.id === vehicleId ? updated : v
        );

        const tire_positions =
          patch.wheel_config && patch.wheel_config !== existing.wheel_config
            ? reconcileTiresForVehicle(
                prev.tire_positions,
                vehicleId,
                patch.wheel_config,
                updated.current_odometer
              )
            : prev.tire_positions;

        return { ...prev, vehicles, tire_positions };
      });
    },
    []
  );

  const addRoute = useCallback((input: RouteInput): RouteMaster => {
    const newRoute: RouteMaster = {
      id: createMutationId('rte'),
      name: input.name.trim(),
      approx_distance_km: Math.max(1, Math.round(input.approx_distance_km)),
      target_mileage_kml: Math.max(0.5, Number(input.target_mileage_kml) || 4.0),
    };
    setState((prev) => ({ ...prev, routes: [...prev.routes, newRoute] }));
    void dispatchMutationRemote('ADD_ROUTE', { id: newRoute.id, ...input });
    return newRoute;
  }, []);

  const updateRoute = useCallback((routeId: string, input: RouteInput) => {
    void dispatchMutationRemote('UPDATE_ROUTE', { routeId, ...input });
    setState((prev) => ({
      ...prev,
      routes: prev.routes.map((r) =>
        r.id === routeId
          ? {
              ...r,
              name: input.name.trim(),
              approx_distance_km: Math.max(
                1,
                Math.round(input.approx_distance_km)
              ),
              target_mileage_kml: Math.max(
                0.5,
                Number(input.target_mileage_kml) || 4.0
              ),
            }
          : r
      ),
    }));
  }, []);

  const deleteRoute = useCallback((routeId: string) => {
    void dispatchMutationRemote('DELETE_ROUTE', { routeId });
    setState((prev) => ({
      ...prev,
      routes: prev.routes.filter((r) => r.id !== routeId),
    }));
  }, []);

  const addDriver = useCallback((input: { name: string; phone: string }): Driver => {
    const newDriver: Driver = {
      id: createMutationId('drv'),
      name: input.name.trim(),
      phone: input.phone.trim() || '+91 —',
    };
    setState((prev) => ({ ...prev, drivers: [...prev.drivers, newDriver] }));
    void dispatchMutationRemote('ADD_DRIVER', { id: newDriver.id, ...input });
    return newDriver;
  }, []);

  const updateDriver = useCallback(
    (driverId: string, input: { name: string; phone: string }) => {
      void dispatchMutationRemote('UPDATE_DRIVER', { driverId, ...input });
      setState((prev) => ({
        ...prev,
        drivers: prev.drivers.map((d) =>
          d.id === driverId
            ? {
                ...d,
                name: input.name.trim(),
                phone: input.phone.trim() || '+91 —',
              }
            : d
        ),
      }));
    },
    []
  );

  const replaceTires = useCallback((input: ReplaceTiresInput) => {
    void dispatchMutationRemote('REPLACE_TIRES', { ...input });
    setState((prev) => {
      const targetIds = new Set(input.positionIds);
      const removedRecords: TireHistoryRecord[] = [];
      const safeOdo = Math.max(0, Math.round(input.fitted_odo));
      const safeTarget = Math.max(1000, Math.round(input.target_km));

      const tire_positions = prev.tire_positions.map((tire) => {
        if (!targetIds.has(tire.id)) return tire;

        const totalRun = Math.max(0, safeOdo - tire.fitted_odo);
        removedRecords.push({
          id: `th-${Date.now().toString(36)}-${tire.sub_position}-${Math.random()
            .toString(36)
            .slice(2, 6)}`,
          vehicle_id: tire.vehicle_id,
          position_id: tire.id,
          axle_id: tire.axle_id,
          side: tire.side,
          sub_position: tire.sub_position,
          pair_id: tire.pair_id,
          tire_type: tire.tire_type,
          brand: tire.brand,
          fitted_odo: tire.fitted_odo,
          removed_odo: safeOdo,
          total_km_run: totalRun,
          removed_date: input.fitted_date,
        });

        return {
          ...tire,
          tire_type: input.tire_type,
          brand: input.brand.trim() || `${input.tire_type} Heavy Duty`,
          fitted_odo: safeOdo,
          fitted_date: input.fitted_date,
          target_km: safeTarget,
        };
      });

      return {
        ...prev,
        tire_positions,
        vehicles: prev.vehicles.map(vehicle =>
          vehicle.id === input.vehicleId && removedRecords.length
            ? { ...vehicle, current_odometer: Math.max(vehicle.current_odometer, safeOdo) }
            : vehicle
        ),
        tire_history: [...removedRecords, ...prev.tire_history],
      };
    });
  }, []);

  const updateTireTarget = useCallback(
    (positionIds: string[], targetKm: number) => {
      void dispatchMutationRemote('UPDATE_TIRE_TARGET', { positionIds, target_km: targetKm });
      const safeTarget = Math.max(1000, Math.round(targetKm));
      const idSet = new Set(positionIds);
      setState((prev) => ({
        ...prev,
        tire_positions: prev.tire_positions.map((t) =>
          idSet.has(t.id) ? { ...t, target_km: safeTarget } : t
        ),
      }));
    },
    []
  );

  const logOilService = useCallback((input: LogOilServiceInput) => {
    void dispatchMutationRemote('LOG_OIL_SERVICE', { ...input });
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map(vehicle =>
        vehicle.id === prev.oil_services.find(service => service.id === input.serviceId)?.vehicle_id
          ? { ...vehicle, current_odometer: Math.max(vehicle.current_odometer, Math.round(input.changed_odo)) }
          : vehicle
      ),
      oil_services: prev.oil_services.map((service) => {
        if (service.id !== input.serviceId) return service;
        const safeOdo = Math.max(0, Math.round(input.changed_odo));
        const newRecord = {
          id: `os-${Date.now().toString(36)}`,
          changed_odo: safeOdo,
          changed_date: input.changed_date,
          brand_note: input.brand_note?.trim() || undefined,
        };
        return {
          ...service,
          last_changed_odo: safeOdo,
          last_changed_date: input.changed_date,
          history: [newRecord, ...service.history],
        };
      }),
    }));
  }, []);

  const updateOilInterval = useCallback(
    (serviceId: string, intervalKm: number) => {
      void dispatchMutationRemote('UPDATE_OIL_INTERVAL', { serviceId, interval_km: intervalKm });
      const safeInterval = Math.max(1000, Math.round(intervalKm));
      setState((prev) => ({
        ...prev,
        oil_services: prev.oil_services.map((s) =>
          s.id === serviceId ? { ...s, interval_km: safeInterval } : s
        ),
      }));
    },
    []
  );

  const canEditTrips = getActiveSupabaseContext()?.role !== 'driver';
  const updateTrip = useCallback((id: string, readings: TripReadings): TripResult => {
    if (!canEditTrips) return { ok: false, error: 'Only owners and managers can edit trips.' };
    const result = correctTrip(state.trips, id, readings);
    if (!result.ok) return result;
    const { trip } = result;
    setState(prev => applyTrip(prev, trip, true));
    void dispatchMutationRemote('UPDATE_TRIP', {
      trip_id: id, end_odo: trip.end_odo, diesel_liters: trip.diesel_liters,
    });
    return result;
  }, [canEditTrips, state.trips]);

  const logTrip = useCallback(
    (input: LogTripInput): TripResult => {
      if (!input.route.trim()) {
        return { ok: false, error: 'Please select or enter the round-trip route.' };
      }
      let resolvedDriverId = input.driver_id;
      let newDriver: Driver | null = null;

      if (!resolvedDriverId && input.new_driver_name?.trim()) {
        resolvedDriverId = createMutationId('drv');
        newDriver = {
          id: resolvedDriverId,
          name: input.new_driver_name.trim(),
          phone: input.new_driver_phone?.trim() || '+91 —',
        };
      }

      if (!resolvedDriverId) {
        return {
          ok: false,
          error: 'Please select a driver or enter a new driver name.',
        };
      }

      const route = input.route.trim();
      const matchedRoute = state.routes.find(r => r.id === input.route_id) ??
        state.routes.find(r => r.name.trim().toLowerCase() === route.toLowerCase());
      const result = calculateTrip({
        id: createMutationId('trip'),
        vehicle_id: input.vehicle_id,
        driver_id: resolvedDriverId,
        route_id: matchedRoute?.id,
        route,
        start_odo: input.start_odo,
        end_odo: input.end_odo,
        diesel_liters: input.diesel_liters,
        completed_at: input.completed_at,
        notes: input.notes?.trim() || undefined,
      });
      if (!result.ok) return result;
      const { trip } = result;
      setState(prev => applyTrip(prev, trip, false, newDriver));
      void dispatchMutationRemote('LOG_HANDOVER_TRIP', {
        ...input, trip_id: trip.id, diesel_liters: trip.diesel_liters,
      }, newDriver?.id);
      return result;
    },
    [state.routes]
  );

  const resetDemoData = useCallback(() => {
    if (isApiConfigured()) return;
    const fresh = createSeedFleetState();
    setState(fresh);
    setSelectedVehicleId(fresh.vehicles[0].id);
    setFocusedTireId(null);

  }, []);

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

  const selectedVehicle = useMemo<Vehicle | undefined>(
    () =>
      state.vehicles.find((v) => v.id === selectedVehicleId) ??
      state.vehicles[0],
    [state.vehicles, selectedVehicleId]
  );

  const selectedSummary = useMemo<VehicleFleetSummary | undefined>(
    () =>
      fleetSummaries.find((s) => s.vehicle.id === selectedVehicle?.id) ??
      fleetSummaries[0],
    [fleetSummaries, selectedVehicle]
  );

  const contextValue = useMemo<FleetContextValue>(
    () => ({
      state,
      hydrated,
      selectedVehicleId,
      selectedVehicle,
      fleetSummaries,
      selectedSummary,
      selectVehicle,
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
      canEditTrips,
      updateTrip,
      resetDemoData,
    }),
    [
      state,
      hydrated,
      selectedVehicleId,
      selectedVehicle,
      fleetSummaries,
      selectedSummary,
      selectVehicle,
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
      canEditTrips,
      updateTrip,
      resetDemoData,
    ]
  );

  return (
    <FleetContext.Provider value={contextValue}>
      {hydrated && children}
    </FleetContext.Provider>
  );
};

export function useFleetStore(): FleetContextValue {
  const ctx = useContext(FleetContext);
  if (!ctx) {
    throw new Error('useFleetStore must be used inside FleetProvider');
  }
  return ctx;
}
