// Pure domain calculations aligned identically with frontend `src/utils/axleLayouts.ts` and `src/utils/telemetry.ts`.

export const DEFAULT_TIRE_TARGET_KM = Object.freeze({
  Original: 65000,
  Retreaded: 40000,
});

export const OIL_SERVICE_META = Object.freeze({
  engine_oil: {
    label: 'Engine Oil',
    shortLabel: 'Engine',
    subtitle: '15W-40 Heavy Duty + Filter',
    defaultIntervalKm: 80000,
  },
  crown_oil: {
    label: 'Crown (Differential) Oil',
    shortLabel: 'Crown',
    subtitle: '85W-140 Hypoid Gear Oil',
    defaultIntervalKm: 100000,
  },
  gearbox_oil: {
    label: 'Gearbox Oil',
    shortLabel: 'Gearbox',
    subtitle: '80W-90 Transmission Fluid',
    defaultIntervalKm: 100000,
  },
  wheel_grease: {
    label: 'Wheel Hub Grease',
    shortLabel: 'Grease',
    subtitle: 'AP3 / Lithium Complex Repack',
    defaultIntervalKm: 50000,
  },
});

export const WHEEL_CONFIGS = new Set(['10', '12', '14', '14_lift', '16']);
export const VEHICLE_STATUSES = new Set(['On Trip', 'At Yard', 'Service Bay']);
export const TIRE_TYPES = new Set(['Original', 'Retreaded']);
export const OIL_TYPES = ['engine_oil', 'crown_oil', 'gearbox_oil', 'wheel_grease'];

export function getAxlesForConfig(config) {
  switch (config) {
    case '10':
      return [
        { axle_id: 'steer-1', label: 'Front Steer Axle', isDual: false },
        { axle_id: 'rear-1', label: 'Rear Axle 1 (Drive)', isDual: true },
        { axle_id: 'rear-2', label: 'Rear Axle 2 (Tag)', isDual: true },
      ];
    case '12':
      return [
        { axle_id: 'steer-1', label: 'Front Steer Axle 1', isDual: false },
        { axle_id: 'steer-2', label: 'Front Steer Axle 2', isDual: false },
        { axle_id: 'rear-1', label: 'Rear Axle 1 (Drive)', isDual: true },
        { axle_id: 'rear-2', label: 'Rear Axle 2 (Tag)', isDual: true },
      ];
    case '14':
      return [
        { axle_id: 'steer-1', label: 'Front Steer Axle', isDual: false },
        { axle_id: 'rear-1', label: 'Rear Axle 1 (Drive)', isDual: true },
        { axle_id: 'rear-2', label: 'Rear Axle 2 (Drive)', isDual: true },
        { axle_id: 'rear-3', label: 'Rear Axle 3 (Tag)', isDual: true },
      ];
    case '14_lift':
      return [
        { axle_id: 'steer-1', label: 'Front Steer Axle 1', isDual: false },
        { axle_id: 'steer-2', label: 'Front Steer Axle 2', isDual: false },
        { axle_id: 'rear-1', label: 'Rear Axle 1 (Drive)', isDual: true },
        { axle_id: 'rear-2', label: 'Rear Axle 2 (Drive)', isDual: true },
        { axle_id: 'lift-1', label: 'Pusher / Lift Axle', isDual: false },
      ];
    case '16':
      return [
        { axle_id: 'steer-1', label: 'Front Steer Axle 1', isDual: false },
        { axle_id: 'steer-2', label: 'Front Steer Axle 2', isDual: false },
        { axle_id: 'rear-1', label: 'Rear Axle 1 (Drive)', isDual: true },
        { axle_id: 'rear-2', label: 'Rear Axle 2 (Drive)', isDual: true },
        { axle_id: 'rear-3', label: 'Rear Axle 3 (Tag)', isDual: true },
      ];
    default:
      return [];
  }
}

export function getExpectedTireSlots(vehicleId, config) {
  const axles = getAxlesForConfig(config);
  const slots = [];
  for (const axle of axles) {
    for (const side of ['L', 'R']) {
      const pair_id = `${vehicleId}__${axle.axle_id}__${side}`;
      if (!axle.isDual) {
        slots.push({
          id: `${pair_id}__single`,
          axle_id: axle.axle_id,
          side,
          sub_position: 'single',
          pair_id,
        });
      } else {
        slots.push({
          id: `${pair_id}__outer`,
          axle_id: axle.axle_id,
          side,
          sub_position: 'outer',
          pair_id,
        });
        slots.push({
          id: `${pair_id}__inner`,
          axle_id: axle.axle_id,
          side,
          sub_position: 'inner',
          pair_id,
        });
      }
    }
  }
  return slots;
}

export function getHealthStatus(percentUsed) {
  if (percentUsed > 90) return 'critical';
  if (percentUsed >= 70) return 'warning';
  return 'healthy';
}

export function computeTireTelemetry(tire, currentOdometer) {
  const safeTarget = tire.target_km > 0 ? tire.target_km : 1;
  const kmRun = Math.max(0, currentOdometer - tire.fitted_odo);
  const rawPercent = (kmRun / safeTarget) * 100;
  const percentUsed = Math.max(0, Math.round(rawPercent * 10) / 10);
  const remainingKm = Math.max(0, tire.target_km - kmRun);
  const health = getHealthStatus(percentUsed);
  return {
    kmRun,
    targetKm: tire.target_km,
    percentUsed,
    remainingKm,
    health,
  };
}

export function computeOilTelemetry(service, currentOdometer) {
  const safeInterval = service.interval_km > 0 ? service.interval_km : 1;
  const kmRun = Math.max(0, currentOdometer - service.last_changed_odo);
  const rawPercent = (kmRun / safeInterval) * 100;
  const percentUsed = Math.max(0, Math.round(rawPercent * 10) / 10);
  const remainingKm = Math.max(0, service.interval_km - kmRun);
  const health = getHealthStatus(percentUsed);
  return {
    kmRun,
    intervalKm: service.interval_km,
    percentUsed,
    remainingKm,
    health,
  };
}

export function computeInsightsSummary(state, filterVehicleId = null) {
  const vehicles = filterVehicleId
    ? state.vehicles.filter((v) => v.id === filterVehicleId)
    : state.vehicles;
  const vehicleMap = new Map(state.vehicles.map((v) => [v.id, v]));
  const trips = filterVehicleId
    ? state.trips.filter((t) => t.vehicle_id === filterVehicleId)
    : state.trips;

  const totalKmLogged = trips.reduce((sum, t) => sum + Math.max(0, t.distance_km), 0);
  const totalDieselLiters = trips.reduce((sum, t) => sum + Math.max(0, t.diesel_liters), 0);
  const fleetAvgMileage = totalDieselLiters > 0 ? totalKmLogged / totalDieselLiters : 0;

  const driverStats = state.drivers
    .map((driver) => {
      const driverTrips = trips.filter((t) => t.driver_id === driver.id);
      const dist = driverTrips.reduce((s, t) => s + Math.max(0, t.distance_km), 0);
      const liters = driverTrips.reduce((s, t) => s + Math.max(0, t.diesel_liters), 0);
      const avg = liters > 0 ? dist / liters : 0;
      const best = driverTrips.reduce((m, t) => (t.avg_mileage > m ? t.avg_mileage : m), 0);
      const dates = driverTrips.map((t) => t.completed_at).sort((a, b) => b.localeCompare(a));
      return {
        driver,
        tripCount: driverTrips.length,
        totalDistanceKm: dist,
        totalDieselLiters: liters,
        avgMileage: avg,
        bestMileage: best,
        lastTripDate: dates[0] ?? null,
      };
    })
    .sort((a, b) => b.avgMileage - a.avgMileage || b.totalDistanceKm - a.totalDistanceKm);

  const routeStats = state.routes.map((route) => {
    const matched = trips.filter(
      (t) =>
        t.route_id === route.id ||
        t.route.trim().toLowerCase() === route.name.trim().toLowerCase()
    );
    const dist = matched.reduce((s, t) => s + Math.max(0, t.distance_km), 0);
    const liters = matched.reduce((s, t) => s + Math.max(0, t.diesel_liters), 0);
    const avg = liters > 0 ? dist / liters : 0;
    return {
      route,
      tripCount: matched.length,
      totalDistanceKm: dist,
      totalDieselLiters: liters,
      avgMileage: avg,
      varianceFromTarget: avg > 0 ? avg - route.target_mileage_kml : 0,
    };
  });

  const alerts = [];
  for (const v of vehicles) {
    const vTires = state.tire_positions.filter((t) => t.vehicle_id === v.id);
    for (const t of vTires) {
      const tel = computeTireTelemetry(t, v.current_odometer);
      if (tel.health !== 'healthy') {
        alerts.push({
          kind: 'tire',
          vehicle_id: v.id,
          reg_number: v.reg_number,
          position_id: t.id,
          label: `${t.axle_id} (${t.side} ${t.sub_position}) · ${t.brand}`,
          percentUsed: tel.percentUsed,
          remainingKm: tel.remainingKm,
          severity: tel.health,
        });
      }
    }
    const vOils = state.oil_services.filter((s) => s.vehicle_id === v.id);
    for (const s of vOils) {
      const tel = computeOilTelemetry(s, v.current_odometer);
      if (tel.health !== 'healthy') {
        alerts.push({
          kind: 'oil',
          vehicle_id: v.id,
          reg_number: v.reg_number,
          service_id: s.id,
          label: OIL_SERVICE_META[s.service_type]?.label ?? s.service_type,
          percentUsed: tel.percentUsed,
          remainingKm: tel.remainingKm,
          severity: tel.health,
        });
      }
    }
  }
  alerts.sort((a, b) => b.percentUsed - a.percentUsed);

  const relevantHistory = filterVehicleId
    ? state.tire_history.filter((h) => h.vehicle_id === filterVehicleId)
    : state.tire_history;

  const originalHistory = relevantHistory.filter((h) => h.tire_type === 'Original');
  const retreadHistory = relevantHistory.filter((h) => h.tire_type === 'Retreaded');

  const avgLife = (arr) =>
    arr.length > 0
      ? Math.round(arr.reduce((s, h) => s + Math.max(0, h.total_km_run), 0) / arr.length)
      : 0;

  return {
    scope_vehicle_id: filterVehicleId,
    vehicle_count: vehicles.length,
    trip_count: trips.length,
    total_km_logged: totalKmLogged,
    total_diesel_liters: totalDieselLiters,
    fleet_avg_mileage_kml: fleetAvgMileage,
    critical_alert_count: alerts.filter((a) => a.severity === 'critical').length,
    warning_alert_count: alerts.filter((a) => a.severity === 'warning').length,
    alerts,
    driver_stats: driverStats,
    route_stats: routeStats,
    tire_lifecycle_summary: {
      total_replaced_count: relevantHistory.length,
      original_replaced_count: originalHistory.length,
      retreaded_replaced_count: retreadHistory.length,
      original_avg_km_run: avgLife(originalHistory),
      retreaded_avg_km_run: avgLife(retreadHistory),
    },
    vehicle_odometers: vehicles.map((v) => ({
      id: v.id,
      reg_number: v.reg_number,
      current_odometer: v.current_odometer,
      status: v.status,
      active_route: v.active_route,
      wheel_config: v.wheel_config,
    })),
  };
}
