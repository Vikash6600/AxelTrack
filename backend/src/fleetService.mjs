import crypto from 'node:crypto';
import { buildDefaultOilServices } from './seedData.mjs';
import {
  computeInsightsSummary,
  computeOilTelemetry,
  computeTireTelemetry,
  DEFAULT_TIRE_TARGET_KM,
  getExpectedTireSlots,
  WHEEL_CONFIGS,
  VEHICLE_STATUSES,
} from './telemetryEngine.mjs';
import {
  ApiError,
  assertFiniteNumber,
  assertNonEmptyString,
  validateAddVehicleInput,
  validateDriverInput,
  validateHandoverTripInput,
  validateTripCorrection,
  validateLogOilServiceInput,
  validateReplaceTiresInput,
  validateRouteInput,
} from './validation.mjs';

function makeId(prefix) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export class FleetService {
  constructor(storage) {
    this.storage = storage;
  }

  #db() {
    return this.storage.getDb();
  }

  #cloneFleet() {
    return structuredClone(this.#db().fleet);
  }

  #runIdempotent(clientMutationId, actionType, payloadSummary, fn) {
    if (clientMutationId) {
      const existing = this.#db().sync_mutations[clientMutationId];
      if (existing && existing.status === 'applied') {
        if (existing.action_type !== actionType) throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'Mutation ID already used for another action.');
        return { ...existing.response_snapshot, idempotent_replay: true };
      }
    }

    if (!clientMutationId) return fn();
    return this.storage.transaction(() => {
      const result = fn();

      const db = this.#db();
      const nextDb = {
        ...db,
        sync_mutations: {
          ...db.sync_mutations,
          [clientMutationId]: {
            client_mutation_id: clientMutationId,
            action_type: actionType,
            payload: payloadSummary,
            response_snapshot: result,
            status: 'applied',
            applied_at: new Date().toISOString(),
          },
        },
      };
      this.storage.commit(nextDb);
      return result;
    });
  }

  getSnapshot() {
    const db = this.#db();
    return {
      data: structuredClone(db.fleet),
      preferences: structuredClone(db.preferences),
      meta: {
        schema_version: db.schema_version,
        server_time: new Date().toISOString(),
        mutation_count: Object.keys(db.sync_mutations).length,
      },
    };
  }

  exportBackup() {
    const db = this.#db();
    return {
      exported_at: new Date().toISOString(),
      schema_version: db.schema_version,
      fleet: structuredClone(db.fleet),
      preferences: structuredClone(db.preferences),
    };
  }

  resetDemoData() {
    const nextDb = this.storage.resetDemoData();
    return {
      ok: true,
      data: structuredClone(nextDb.fleet),
      preferences: structuredClone(nextDb.preferences),
    };
  }

  getPreferences() {
    return structuredClone(this.#db().preferences);
  }

  updatePreferences(body) {
    const db = this.#db();
    const current = db.preferences;
    const nextTheme = body?.theme_mode ?? current.theme_mode;
    if (!['light', 'dark', 'system'].includes(nextTheme)) {
      throw new ApiError(400, 'INVALID_THEME_MODE', 'theme_mode must be light, dark, or system.');
    }

    const patchSections = body?.home_sections ?? {};
    const nextSections = {
      heroMileage:
        typeof patchSections.heroMileage === 'boolean'
          ? patchSections.heroMileage
          : current.home_sections.heroMileage,
      quickActions:
        typeof patchSections.quickActions === 'boolean'
          ? patchSections.quickActions
          : current.home_sections.quickActions,
      fleetLorries:
        typeof patchSections.fleetLorries === 'boolean'
          ? patchSections.fleetLorries
          : current.home_sections.fleetLorries,
      needsAction:
        typeof patchSections.needsAction === 'boolean'
          ? patchSections.needsAction
          : current.home_sections.needsAction,
      lastHandover:
        typeof patchSections.lastHandover === 'boolean'
          ? patchSections.lastHandover
          : current.home_sections.lastHandover,
    };

    const nextPrefs = {
      theme_mode: nextTheme,
      home_sections: nextSections,
    };

    this.storage.commit({ ...db, preferences: nextPrefs });
    return structuredClone(nextPrefs);
  }

  listVehicles() {
    const fleet = this.#db().fleet;
    return fleet.vehicles.map((v) => {
      const tires = fleet.tire_positions.filter((t) => t.vehicle_id === v.id);
      const oils = fleet.oil_services.filter((s) => s.vehicle_id === v.id);
      const tireAlerts = tires.filter(
        (t) => computeTireTelemetry(t, v.current_odometer).health !== 'healthy'
      ).length;
      const oilAlerts = oils.filter(
        (s) => computeOilTelemetry(s, v.current_odometer).health !== 'healthy'
      ).length;
      return {
        ...v,
        tire_count: tires.length,
        tire_alert_count: tireAlerts,
        oil_alert_count: oilAlerts,
      };
    });
  }

  addVehicle(body, clientMutationId = null) {
    const input = validateAddVehicleInput(body);
    return this.#runIdempotent(
      clientMutationId,
      'ADD_VEHICLE',
      { reg_number: input.reg_number, wheel_config: input.wheel_config },
      () => {
        const db = this.#db();
        const fleet = this.#cloneFleet();
        const duplicate = fleet.vehicles.find(
          (v) => v.reg_number.trim().toLowerCase() === input.reg_number.toLowerCase()
        );
        if (duplicate) {
          throw new ApiError(
            409,
            'DUPLICATE_REG_NUMBER',
            `Lorry ${input.reg_number} already exists.`
          );
        }

        const slug = input.reg_number.toLowerCase().replace(/[^a-z0-9]+/g, '');
        const requestedId =
          typeof body?.id === 'string' && /^veh-[a-z0-9-]+$/i.test(body.id.trim())
            ? body.id.trim()
            : null;
        const id = requestedId ?? `veh-${slug.slice(-6)}-${crypto.randomUUID().slice(0, 4)}`;
        if (fleet.vehicles.some(v => v.id === id)) throw new ApiError(409, 'DUPLICATE_ID', 'Vehicle ID already exists.');
        const vehicle = {
          id,
          reg_number: input.reg_number,
          model_name: input.model_name,
          wheel_config: input.wheel_config,
          current_odometer: input.current_odometer,
          active_route: input.active_route,
          status: input.status,
        };

        const slots = getExpectedTireSlots(id, vehicle.wheel_config);
        const newTires = slots.map((slot) => ({
          id: slot.id,
          vehicle_id: id,
          axle_id: slot.axle_id,
          side: slot.side,
          sub_position: slot.sub_position,
          pair_id: slot.pair_id,
          tire_type: 'Original',
          brand: 'MRF Muscle Lug 295/90R20',
          fitted_odo: vehicle.current_odometer,
          fitted_date: todayIso(),
          target_km: DEFAULT_TIRE_TARGET_KM.Original,
        }));
        const newOils = buildDefaultOilServices(vehicle).map(service => ({
          ...service, last_changed_odo: vehicle.current_odometer, last_changed_date: todayIso(),
        }));

        fleet.vehicles.push(vehicle);
        fleet.tire_positions.push(...newTires);
        fleet.oil_services.push(...newOils);

        this.storage.commit({ ...db, fleet });
        return { vehicle, tire_positions: newTires, oil_services: newOils };
      }
    );
  }

  updateVehicle(vehicleId, patch) {
    const db = this.#db();
    const fleet = this.#cloneFleet();
    const idx = fleet.vehicles.findIndex((v) => v.id === vehicleId);
    if (idx === -1) {
      throw new ApiError(404, 'VEHICLE_NOT_FOUND', `Vehicle ${vehicleId} not found.`);
    }

    const current = fleet.vehicles[idx];
    const nextReg =
      patch?.reg_number !== undefined
        ? assertNonEmptyString(patch.reg_number, 'Registration number', 32).toUpperCase()
        : current.reg_number;

    const regCollision = fleet.vehicles.find(
      (v) => v.id !== vehicleId && v.reg_number.trim().toLowerCase() === nextReg.toLowerCase()
    );
    if (regCollision) {
      throw new ApiError(409, 'DUPLICATE_REG_NUMBER', `Lorry ${nextReg} already exists.`);
    }

    const nextConfig = patch?.wheel_config ?? current.wheel_config;
    if (!WHEEL_CONFIGS.has(nextConfig)) {
      throw new ApiError(400, 'INVALID_WHEEL_CONFIG', `Unsupported wheel_config: ${nextConfig}.`);
    }

    const nextStatus = patch?.status ?? current.status;
    if (!VEHICLE_STATUSES.has(nextStatus)) {
      throw new ApiError(400, 'INVALID_STATUS', `Unsupported lorry status: ${nextStatus}.`);
    }

    const nextOdo =
      patch?.current_odometer !== undefined
        ? Math.round(assertFiniteNumber(patch.current_odometer, 'Current odometer', { min: 0 }))
        : current.current_odometer;

    if (nextOdo < current.current_odometer && patch?.allow_odo_Correction !== true) {
      throw new ApiError(
        400,
        'MONOTONIC_ODOMETER_VIOLATION',
        `Odometer (${nextOdo}) cannot decrease below current reading (${current.current_odometer}).`
      );
    }

    const updatedVehicle = {
      ...current,
      reg_number: nextReg,
      wheel_config: nextConfig,
      current_odometer: nextOdo,
      status: nextStatus,
      active_route:
        typeof patch?.active_route === 'string' && patch.active_route.trim().length > 0
          ? patch.active_route.trim().slice(0, 180)
          : current.active_route,
      model_name:
        patch?.model_name !== undefined
          ? patch.model_name?.trim() || undefined
          : current.model_name,
    };

    fleet.vehicles[idx] = updatedVehicle;

    // Reconcile tire slots if wheel_config changed
    const expectedSlots = getExpectedTireSlots(vehicleId, nextConfig);
    const existingById = new Map(
      fleet.tire_positions.filter((t) => t.vehicle_id === vehicleId).map((t) => [t.id, t])
    );
    const expectedIdSet = new Set(expectedSlots.map((s) => s.id));
    const keptOtherVehicles = fleet.tire_positions.filter((t) => t.vehicle_id !== vehicleId);
    const syncedVehicleTires = expectedSlots.map(
      (slot) =>
        existingById.get(slot.id) ?? {
          id: slot.id,
          vehicle_id: vehicleId,
          axle_id: slot.axle_id,
          side: slot.side,
          sub_position: slot.sub_position,
          pair_id: slot.pair_id,
          tire_type: 'Original',
          brand: 'MRF Muscle Lug 295/90R20',
          fitted_odo: updatedVehicle.current_odometer,
          fitted_date: todayIso(),
          target_km: DEFAULT_TIRE_TARGET_KM.Original,
        }
    );
    fleet.tire_positions = [...keptOtherVehicles, ...syncedVehicleTires.filter((t) => expectedIdSet.has(t.id))];

    this.storage.commit({ ...db, fleet });
    return { vehicle: updatedVehicle, tire_positions: syncedVehicleTires };
  }

  listRoutes() {
    return structuredClone(this.#db().fleet.routes);
  }

  addRoute(body, mutationId = null) {
    if (mutationId) return this.#runIdempotent(mutationId, 'ADD_ROUTE', body, () => this.addRoute(body));
    const input = validateRouteInput(body);
    const db = this.#db();
    const fleet = this.#cloneFleet();
    const exists = fleet.routes.some(
      (r) => r.name.trim().toLowerCase() === input.name.toLowerCase()
    );
    if (exists) {
      throw new ApiError(409, 'DUPLICATE_ROUTE', 'This route already exists in Route Master.');
    }
    const requestedId =
      typeof body?.id === 'string' && /^rte-[a-z0-9-]+$/i.test(body.id.trim())
        ? body.id.trim()
        : null;
    const route = { id: requestedId ?? makeId('rte'), ...input };
    if (fleet.routes.some(row => row.id === route.id)) throw new ApiError(409, 'DUPLICATE_ID', 'Record ID already exists.');
    fleet.routes.push(route);
    this.storage.commit({ ...db, fleet });
    return { route };
  }

  updateRoute(routeId, body) {
    const input = validateRouteInput(body);
    const db = this.#db();
    const fleet = this.#cloneFleet();
    const idx = fleet.routes.findIndex((r) => r.id === routeId);
    if (idx === -1) {
      throw new ApiError(404, 'ROUTE_NOT_FOUND', `Route ${routeId} not found.`);
    }
    const duplicate = fleet.routes.find(
      (r) => r.id !== routeId && r.name.trim().toLowerCase() === input.name.toLowerCase()
    );
    if (duplicate) {
      throw new ApiError(409, 'DUPLICATE_ROUTE', 'Another route with this name already exists.');
    }
    fleet.routes[idx] = { ...fleet.routes[idx], ...input };
    this.storage.commit({ ...db, fleet });
    return { route: fleet.routes[idx] };
  }

  deleteRoute(routeId) {
    const db = this.#db();
    const fleet = this.#cloneFleet();
    const idx = fleet.routes.findIndex((r) => r.id === routeId);
    if (idx === -1) {
      throw new ApiError(404, 'ROUTE_NOT_FOUND', `Route ${routeId} not found.`);
    }
    const [removed] = fleet.routes.splice(idx, 1);
    this.storage.commit({ ...db, fleet });
    return { deleted: removed, routes: fleet.routes };
  }

  listDrivers() {
    return structuredClone(this.#db().fleet.drivers);
  }

  addDriver(body, mutationId = null) {
    if (mutationId) return this.#runIdempotent(mutationId, 'ADD_DRIVER', body, () => this.addDriver(body));
    const input = validateDriverInput(body);
    const db = this.#db();
    const fleet = this.#cloneFleet();
    const requestedId =
      typeof body?.id === 'string' && /^drv-[a-z0-9-]+$/i.test(body.id.trim())
        ? body.id.trim()
        : null;
    const driver = { id: requestedId ?? makeId('drv'), ...input };
    if (fleet.drivers.some(row => row.id === driver.id)) throw new ApiError(409, 'DUPLICATE_ID', 'Record ID already exists.');
    fleet.drivers.push(driver);
    this.storage.commit({ ...db, fleet });
    return { driver };
  }

  updateDriver(driverId, body) {
    const input = validateDriverInput(body);
    const db = this.#db();
    const fleet = this.#cloneFleet();
    const idx = fleet.drivers.findIndex((d) => d.id === driverId);
    if (idx === -1) {
      throw new ApiError(404, 'DRIVER_NOT_FOUND', `Driver ${driverId} not found.`);
    }
    fleet.drivers[idx] = { ...fleet.drivers[idx], ...input };
    this.storage.commit({ ...db, fleet });
    return { driver: fleet.drivers[idx] };
  }

  listTrips({ vehicleId = null, driverId = null, routeId = null } = {}) {
    const fleet = this.#db().fleet;
    return fleet.trips
      .filter((t) => (!vehicleId || t.vehicle_id === vehicleId))
      .filter((t) => (!driverId || t.driver_id === driverId))
      .filter((t) => (!routeId || t.route_id === routeId));
  }

  logHandoverTrip(body, clientMutationId = null) {
    const input = validateHandoverTripInput(body);
    return this.#runIdempotent(
      clientMutationId,
      'LOG_HANDOVER_TRIP',
      {
        vehicle_id: input.vehicle_id,
        start_odo: input.start_odo,
        end_odo: input.end_odo,
        diesel_liters: input.diesel_liters,
      },
      () => {
        const db = this.#db();
        const fleet = this.#cloneFleet();
        const vIdx = fleet.vehicles.findIndex((v) => v.id === input.vehicle_id);
        if (vIdx === -1) {
          throw new ApiError(404, 'VEHICLE_NOT_FOUND', 'Selected lorry not found.');
        }

        let driver = null;
        let newlyCreatedDriver = false;
        if (input.driver_id) {
          driver = fleet.drivers.find((d) => d.id === input.driver_id) ?? null;
          if (!driver) {
            throw new ApiError(404, 'DRIVER_NOT_FOUND', `Driver ${input.driver_id} not found.`);
          }
        } else {
          driver = {
            id: /^drv-[a-z0-9-]{1,70}$/i.test(clientMutationId) ? clientMutationId : makeId('drv'),
            name: input.new_driver_name,
            phone: input.new_driver_phone ?? '+91 —',
          };
          if (fleet.drivers.some(row => row.id === driver.id)) throw new ApiError(409, 'DUPLICATE_ID', 'Driver already exists.');
          fleet.drivers.push(driver);
          newlyCreatedDriver = true;
        }

        const matchedRoute =
          fleet.routes.find((r) => r.id === input.route_id) ??
          fleet.routes.find(
            (r) => r.name.trim().toLowerCase() === input.route.toLowerCase()
          );

        const distance_km = input.end_odo - input.start_odo;
        const avg_mileage = distance_km / input.diesel_liters;

        const trip = {
          id: input.trip_id ?? makeId('trip'),
          vehicle_id: input.vehicle_id,
          driver_id: driver.id,
          route_id: matchedRoute?.id,
          route: input.route,
          start_odo: input.start_odo,
          end_odo: input.end_odo,
          distance_km,
          diesel_liters: input.diesel_liters,
          avg_mileage,
          completed_at: input.completed_at,
          notes: input.notes,
        };

        if (fleet.trips.some(row => row.id === trip.id)) {
          throw new ApiError(409, 'DUPLICATE_ID', 'Trip ID already exists.');
        }
        fleet.trips = [trip, ...fleet.trips];

        const updatedVehicle = {
          ...fleet.vehicles[vIdx],
          current_odometer: Math.max(fleet.vehicles[vIdx].current_odometer, input.end_odo),
          active_route: input.end_odo >= fleet.vehicles[vIdx].current_odometer ? input.route : fleet.vehicles[vIdx].active_route,
        };
        fleet.vehicles[vIdx] = updatedVehicle;

        this.storage.commit({ ...db, fleet });
        return { trip, vehicle: updatedVehicle, driver, newly_created_driver: newlyCreatedDriver };
      }
    );
  }

  updateTrip(tripId, body, clientMutationId = null) {
    const readings = validateTripCorrection(body);
    return this.#runIdempotent(clientMutationId, 'UPDATE_TRIP', { trip_id: tripId, ...readings }, () => {
      const db = this.#db();
      const fleet = this.#cloneFleet();
      const trip = fleet.trips.find(row => row.id === tripId);
      if (!trip) throw new ApiError(404, 'TRIP_NOT_FOUND', 'Trip not found.');
      const distance = readings.end_odo - trip.start_odo;
      if (distance <= 0) throw new ApiError(400, 'INVALID_ODOMETER_RANGE', 'Closing odometer must exceed starting odometer.');
      const overlaps = fleet.trips.some(row =>
        row.vehicle_id === trip.vehicle_id && row.id !== trip.id &&
        row.start_odo >= trip.end_odo && row.start_odo < readings.end_odo
      );
      if (overlaps) throw new ApiError(409, 'TRIP_OVERLAP', 'Closing odometer exceeds the start of another trip.');
      const vehicle = fleet.vehicles.find(row => row.id === trip.vehicle_id);
      if (!vehicle) throw new ApiError(404, 'VEHICLE_NOT_FOUND', 'Lorry for this trip was not found.');
      Object.assign(trip, readings, { distance_km: distance, avg_mileage: distance / readings.diesel_liters });
      vehicle.current_odometer = Math.max(vehicle.current_odometer, readings.end_odo);
      this.storage.commit({ ...db, fleet });
      return { trip, vehicle };
    });
  }

  listTires(vehicleId = null) {
    const fleet = this.#db().fleet;
    const vehicleMap = new Map(fleet.vehicles.map((v) => [v.id, v]));
    const rows = vehicleId
      ? fleet.tire_positions.filter((t) => t.vehicle_id === vehicleId)
      : fleet.tire_positions;

    return rows.map((tire) => {
      const v = vehicleMap.get(tire.vehicle_id);
      const telemetry = computeTireTelemetry(tire, v?.current_odometer ?? tire.fitted_odo);
      return { ...tire, telemetry };
    });
  }

  listTireHistory({ vehicleId = null, positionId = null } = {}) {
    return this.#db().fleet.tire_history
      .filter((h) => (!vehicleId || h.vehicle_id === vehicleId))
      .filter((h) => (!positionId || h.position_id === positionId));
  }

  replaceTires(body, clientMutationId = null) {
    const input = validateReplaceTiresInput(body);
    return this.#runIdempotent(
      clientMutationId,
      'REPLACE_TIRES',
      {
        vehicleId: input.vehicleId,
        positionIds: input.positionIds,
        tire_type: input.tire_type,
      },
      () => {
        const db = this.#db();
        const fleet = this.#cloneFleet();
        const vIdx = fleet.vehicles.findIndex((v) => v.id === input.vehicleId);
        if (vIdx === -1) {
          throw new ApiError(404, 'VEHICLE_NOT_FOUND', `Vehicle ${input.vehicleId} not found.`);
        }

        const targetSet = new Set(input.positionIds);
        const matchedPositions = fleet.tire_positions.filter(
          (t) => t.vehicle_id === input.vehicleId && targetSet.has(t.id)
        );
        if (matchedPositions.length !== targetSet.size) {
          throw new ApiError(
            404,
            'TIRE_POSITION_NOT_FOUND',
            'One or more tyre position IDs were not found on the selected lorry.'
          );
        }

        const archived = [];
        const updatedPositions = [];

        fleet.tire_positions = fleet.tire_positions.map((tire) => {
          if (tire.vehicle_id !== input.vehicleId || !targetSet.has(tire.id)) {
            return tire;
          }
          const safeRemovedOdo = Math.max(input.fitted_odo, tire.fitted_odo);
          const histEntry = {
            id: makeId('th'),
            vehicle_id: tire.vehicle_id,
            position_id: tire.id,
            axle_id: tire.axle_id,
            side: tire.side,
            sub_position: tire.sub_position,
            pair_id: tire.pair_id,
            tire_type: tire.tire_type,
            brand: tire.brand,
            fitted_odo: tire.fitted_odo,
            removed_odo: safeRemovedOdo,
            total_km_run: Math.max(0, safeRemovedOdo - tire.fitted_odo),
            removed_date: input.fitted_date,
          };
          archived.push(histEntry);

          const nextTire = {
            ...tire,
            tire_type: input.tire_type,
            brand: input.brand,
            fitted_odo: input.fitted_odo,
            fitted_date: input.fitted_date,
            target_km: input.target_km,
          };
          updatedPositions.push(nextTire);
          return nextTire;
        });

        fleet.tire_history = [...archived, ...fleet.tire_history];
        fleet.vehicles[vIdx] = {
          ...fleet.vehicles[vIdx],
          current_odometer: Math.max(fleet.vehicles[vIdx].current_odometer, input.fitted_odo),
        };

        this.storage.commit({ ...db, fleet });
        return {
          archived,
          updated_positions: updatedPositions,
          vehicle: fleet.vehicles[vIdx],
        };
      }
    );
  }

  updateTireTarget(body) {
    const rawIds = body?.positionIds ?? body?.position_ids;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      throw new ApiError(400, 'POSITIONS_REQUIRED', 'At least one positionId is required.');
    }
    const positionIds = rawIds.map((id) => assertNonEmptyString(id, 'positionId', 120));
    const target_km = Math.round(
      assertFiniteNumber(body?.target_km ?? body?.targetKm, 'Target km', { min: 1, allowZero: false })
    );

    const db = this.#db();
    const fleet = this.#cloneFleet();
    const idSet = new Set(positionIds);
    const updated = [];

    fleet.tire_positions = fleet.tire_positions.map((t) => {
      if (!idSet.has(t.id)) return t;
      const next = { ...t, target_km };
      updated.push(next);
      return next;
    });

    if (updated.length === 0) {
      throw new ApiError(404, 'TIRE_POSITION_NOT_FOUND', 'No matching tyre positions found.');
    }

    this.storage.commit({ ...db, fleet });
    return { updated_positions: updated };
  }

  listOils(vehicleId = null) {
    const fleet = this.#db().fleet;
    const vehicleMap = new Map(fleet.vehicles.map((v) => [v.id, v]));
    const rows = vehicleId
      ? fleet.oil_services.filter((s) => s.vehicle_id === vehicleId)
      : fleet.oil_services;

    return rows.map((service) => {
      const v = vehicleMap.get(service.vehicle_id);
      const telemetry = computeOilTelemetry(service, v?.current_odometer ?? service.last_changed_odo);
      return { ...service, telemetry };
    });
  }

  logOilService(body, clientMutationId = null) {
    const input = validateLogOilServiceInput(body);
    return this.#runIdempotent(
      clientMutationId,
      'LOG_OIL_SERVICE',
      { serviceId: input.serviceId, changed_odo: input.changed_odo },
      () => {
        const db = this.#db();
        const fleet = this.#cloneFleet();
        const sIdx = fleet.oil_services.findIndex((s) => s.id === input.serviceId);
        if (sIdx === -1) {
          throw new ApiError(404, 'OIL_SERVICE_NOT_FOUND', `Oil service ${input.serviceId} not found.`);
        }

        const currentService = fleet.oil_services[sIdx];
        const historyEntry = {
          id: makeId('oilh'),
          changed_odo: input.changed_odo,
          changed_date: input.changed_date,
          brand_note: input.brand_note,
        };

        const updatedService = {
          ...currentService,
          last_changed_odo: input.changed_odo,
          last_changed_date: input.changed_date,
          history: [historyEntry, ...currentService.history],
        };
        fleet.oil_services[sIdx] = updatedService;

        let updatedVehicle = null;
        fleet.vehicles = fleet.vehicles.map((v) => {
          if (v.id !== currentService.vehicle_id) return v;
          updatedVehicle = {
            ...v,
            current_odometer: Math.max(v.current_odometer, input.changed_odo),
          };
          return updatedVehicle;
        });

        this.storage.commit({ ...db, fleet });
        return { service: updatedService, history_entry: historyEntry, vehicle: updatedVehicle };
      }
    );
  }

  updateOilInterval(serviceId, body) {
    const interval_km = Math.round(
      assertFiniteNumber(body?.interval_km ?? body?.intervalKm, 'interval_km', {
        min: 1000,
        allowZero: false,
      })
    );
    const db = this.#db();
    const fleet = this.#cloneFleet();
    const sIdx = fleet.oil_services.findIndex((s) => s.id === serviceId);
    if (sIdx === -1) {
      throw new ApiError(404, 'OIL_SERVICE_NOT_FOUND', `Oil service ${serviceId} not found.`);
    }
    fleet.oil_services[sIdx] = { ...fleet.oil_services[sIdx], interval_km };
    this.storage.commit({ ...db, fleet });
    return { service: fleet.oil_services[sIdx] };
  }

  getInsightsSummary(vehicleId = null) {
    const fleet = this.#db().fleet;
    if (vehicleId && !fleet.vehicles.some((v) => v.id === vehicleId)) {
      throw new ApiError(404, 'VEHICLE_NOT_FOUND', `Vehicle ${vehicleId} not found.`);
    }
    return computeInsightsSummary(fleet, vehicleId);
  }

  applyBatchSync(mutations) {
    if (!Array.isArray(mutations)) {
      throw new ApiError(400, 'INVALID_BATCH', 'mutations must be an array.');
    }
    const receipts = [];
    const blockedTripIds = new Set();
    for (const item of mutations) {
      const mutationId = item?.client_mutation_id ?? null;
      const actionType = item?.action_type;
      const payload = item?.payload ?? {};
      const tripId = (actionType === 'UPDATE_TRIP' || actionType === 'LOG_HANDOVER_TRIP') &&
        typeof payload.trip_id === 'string' ? payload.trip_id.trim() : null;
      try {
        if (tripId && blockedTripIds.has(tripId)) {
          throw new ApiError(409, 'TRIP_SYNC_PENDING', 'An earlier change to this trip must sync first.');
        }
        let data = null;
        switch (actionType) {
          case 'ADD_VEHICLE':
            data = this.addVehicle(payload, mutationId);
            break;
          case 'UPDATE_VEHICLE':
            data = this.#runIdempotent(mutationId, actionType, payload, () => this.updateVehicle(payload.vehicleId, payload.patch ?? payload));
            break;
          case 'ADD_ROUTE':
            data = this.addRoute(payload, mutationId);
            break;
          case 'UPDATE_ROUTE':
            data = this.#runIdempotent(mutationId, actionType, payload, () => this.updateRoute(payload.routeId, payload));
            break;
          case 'DELETE_ROUTE':
            data = this.#runIdempotent(mutationId, actionType, payload, () => this.deleteRoute(payload.routeId));
            break;
          case 'ADD_DRIVER':
            data = this.addDriver(payload, mutationId);
            break;
          case 'UPDATE_DRIVER':
            data = this.#runIdempotent(mutationId, actionType, payload, () => this.updateDriver(payload.driverId, payload));
            break;
          case 'LOG_HANDOVER_TRIP':
            data = this.logHandoverTrip(payload, mutationId);
            break;
          case 'UPDATE_TRIP':
            data = this.updateTrip(payload.trip_id, payload, mutationId);
            break;
          case 'REPLACE_TIRES':
            data = this.replaceTires(payload, mutationId);
            break;
          case 'UPDATE_TIRE_TARGET':
            data = this.#runIdempotent(mutationId, actionType, payload, () => this.updateTireTarget(payload));
            break;
          case 'LOG_OIL_SERVICE':
            data = this.logOilService(payload, mutationId);
            break;
          case 'UPDATE_OIL_INTERVAL':
            data = this.#runIdempotent(mutationId, actionType, payload, () => this.updateOilInterval(payload.serviceId, payload));
            break;
          case 'UPDATE_PREFERENCES':
            data = this.#runIdempotent(mutationId, actionType, payload, () => this.updatePreferences(payload));
            break;
          default:
            throw new ApiError(400, 'UNKNOWN_ACTION', `Unsupported sync action: ${String(actionType)}`);
        }
        receipts.push({
          client_mutation_id: mutationId,
          action_type: actionType,
          ok: true,
          data,
        });
      } catch (err) {
        if (tripId) blockedTripIds.add(tripId);
        receipts.push({
          client_mutation_id: mutationId,
          action_type: actionType,
          ok: false,
          error: {
            code: err instanceof ApiError ? err.code : 'SYNC_ERROR',
            message: err instanceof Error ? err.message : 'Mutation failed',
          },
        });
      }
    }
    return {
      receipts,
      snapshot: this.getSnapshot(),
    };
  }

  getRequestLogs(limit = 50) {
    const safeLimit = Math.min(250, Math.max(1, Number(limit) || 50));
    const logs = this.#db().request_logs;
    return logs.slice(-safeLimit).reverse();
  }
}
